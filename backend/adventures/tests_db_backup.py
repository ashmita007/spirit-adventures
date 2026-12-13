import base64
import json
import os
import sqlite3
import tempfile
from unittest import mock

from django.test import SimpleTestCase

import github_db_backup as gb


class FakeGitHub:
    """Keeps blobs, commits and one branch in memory, like the GitHub git data API."""

    def __init__(self, empty=False):
        self.objects, self.ref, self.n = {}, None, 0
        self.empty, self.readme_added = empty, False
        self.daily = {}

    def _id(self, obj):
        self.n += 1
        sha = f'sha{self.n}'
        self.objects[sha] = obj
        return sha

    def __call__(self, method, path, body=None, accept='', ok=(200, 201)):
        if '/contents/daily/' in path:
            name = path.split('/contents/')[1]
            if method == 'GET':
                return (200, {'sha': f'd-{name}'}) if name in self.daily else (404, None)
            assert name not in self.daily, 'a daily copy is written once'
            self.daily[name] = base64.b64decode(body['content'])
            return 201, {}
        if method == 'PUT' and path.endswith('/contents/README.md'):
            assert 'branch' not in body
            self.empty, self.readme_added = False, self.readme_added + 1
            return 201, {}
        if method == 'POST' and path.endswith('/git/blobs') and self.empty:
            raise gb.BackupError('GitHub POST /git/blobs: HTTP 409 Git Repository is empty.', status=409)
        if method == 'POST' and path.endswith('/git/blobs'):
            return 201, {'sha': self._id(base64.b64decode(body['content']))}
        if method == 'POST' and path.endswith('/git/trees'):
            return 201, {'sha': self._id({e['path']: e['sha'] for e in body['tree']})}
        if method == 'POST' and path.endswith('/git/commits'):
            assert body['parents'] == []
            return 201, {'sha': self._id(body['tree'])}
        if method == 'GET' and '/git/ref/' in path:
            return (200, {}) if self.ref else (404, None)
        if method in ('POST', 'PATCH') and '/git/refs' in path:
            self.ref = body['sha']
            return 200, {}
        if method == 'GET' and '/contents/' in path:
            if not self.ref:
                return 404, None
            name = path.split('/contents/')[1].split('?')[0]
            tree = self.objects[self.objects[self.ref]]
            return 200, self.objects[tree[name]]
        raise AssertionError(f'unexpected {method} {path}')


ENV = {'GITHUB_BACKUP_TOKEN': 't', 'GITHUB_BACKUP_REPO': 'me/backups',
       'GITHUB_BACKUP_BRANCH': 'app', 'RENDER_GIT_COMMIT': 'build1'}


def make_db(path, value):
    conn = sqlite3.connect(path)
    conn.execute('CREATE TABLE IF NOT EXISTS t (v TEXT)')
    conn.execute('DELETE FROM t')
    conn.execute('INSERT INTO t VALUES (?)', (value,))
    conn.commit()
    conn.close()


def read_db(path):
    conn = sqlite3.connect(path)
    try:
        return conn.execute('SELECT v FROM t').fetchone()[0]
    finally:
        conn.close()


@mock.patch.dict(os.environ, ENV)
class GitHubDbBackupTests(SimpleTestCase):
    def setUp(self):
        gb._daily_done = None
        self.dir = tempfile.TemporaryDirectory()
        self.db = os.path.join(self.dir.name, 'db.sqlite3')
        self.gh = FakeGitHub()
        patcher = mock.patch.object(gb, '_request', self.gh)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.addCleanup(self.dir.cleanup)

    def test_restart_gets_back_the_saved_database(self):
        make_db(self.db, 'live group made after deploy')
        self.assertTrue(gb.push(self.db))
        # Render restart: disk goes back to the build copy, without the state file.
        make_db(self.db, 'build copy')
        os.unlink(self.db + '.backup-state.json')
        meta = gb.restore(self.db)
        self.assertEqual(meta['build'], 'build1')
        self.assertEqual(read_db(self.db), 'live group made after deploy')

    def test_empty_backup_repository_gets_a_first_commit(self):
        # GitHub's git data API answers 409 until a repository has one commit.
        self.gh.empty = True
        make_db(self.db, 'first enquiry')
        self.assertTrue(gb.push(self.db))
        self.assertEqual(self.gh.readme_added, 1)
        make_db(self.db, 'build copy')
        os.unlink(self.db + '.backup-state.json')
        gb.restore(self.db)
        self.assertEqual(read_db(self.db), 'first enquiry')

    def test_other_upload_errors_are_not_hidden(self):
        def fail(*args, **kwargs):
            raise gb.BackupError('GitHub POST /git/blobs: HTTP 401', status=401)
        with mock.patch.object(gb, '_request', fail):
            make_db(self.db, 'v1')
            with self.assertRaises(gb.BackupError):
                gb.push(self.db)

    def test_current_database_is_left_alone(self):
        make_db(self.db, 'v1')
        gb.push(self.db)
        self.assertIsNone(gb.restore(self.db))
        self.assertEqual(read_db(self.db), 'v1')

    def test_unchanged_database_is_not_saved_twice(self):
        make_db(self.db, 'v1')
        self.assertTrue(gb.push(self.db))
        self.assertFalse(gb.push(self.db))

    def test_branch_keeps_a_single_commit(self):
        make_db(self.db, 'v1')
        gb.push(self.db)
        make_db(self.db, 'v2')
        gb.push(self.db)
        meta = json.loads(self.gh('GET', '/contents/meta.json?ref=app')[1])
        self.assertEqual(meta['sha256'], gb.snapshot(self.db)[1])

    def test_nothing_saved_yet(self):
        make_db(self.db, 'build copy')
        self.assertIsNone(gb.restore(self.db))
        self.assertEqual(read_db(self.db), 'build copy')

    def test_corrupt_download_is_rejected(self):
        make_db(self.db, 'v1')
        gb.push(self.db)
        os.unlink(self.db + '.backup-state.json')
        with mock.patch.object(gb, '_download_db', return_value=__import__('gzip').compress(b'not sqlite')):
            with self.assertRaises(gb.BackupError):
                gb.restore(self.db)
        self.assertEqual(read_db(self.db), 'v1')

    def test_each_day_keeps_its_own_copy(self):
        make_db(self.db, 'morning')
        gb.push(self.db)
        make_db(self.db, 'evening')
        gb.push(self.db)
        self.assertEqual(len(self.gh.daily), 1)  # same day: one file, never rewritten
        (name, gz), = self.gh.daily.items()
        self.assertRegex(name, r'^daily/app/\d{4}-\d{2}-\d{2}\.sqlite3\.gz$')
        restored = os.path.join(self.dir.name, 'daily.sqlite3')
        with open(restored, 'wb') as handle:
            handle.write(__import__('gzip').decompress(gz))
        self.assertEqual(read_db(restored), 'morning')

    def test_failed_restore_never_overwrites_the_saved_copy(self):
        make_db(self.db, 'good live data')
        gb.push(self.db)
        saved = self.gh.ref
        make_db(self.db, 'stale image copy')
        os.unlink(self.db + '.backup-state.json')
        with mock.patch.object(gb, 'restore', side_effect=gb.BackupError('network down')), \
                mock.patch.object(gb.time, 'sleep'):
            self.assertEqual(gb.main(['x', 'restore', self.db]), 1)
        self.assertFalse(gb.push(self.db))
        self.assertEqual(self.gh.ref, saved)
        # A later successful restore lifts the block.
        self.assertEqual(gb.main(['x', 'restore', self.db]), 0)
        self.assertEqual(read_db(self.db), 'good live data')
        make_db(self.db, 'new enquiry')
        self.assertTrue(gb.push(self.db))

    @mock.patch.dict(os.environ, {'GITHUB_BACKUP_TOKEN': ''})
    def test_off_without_settings(self):
        make_db(self.db, 'v1')
        self.assertFalse(gb.push(self.db))
        self.assertIsNone(gb.restore(self.db))
