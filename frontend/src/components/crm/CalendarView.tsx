'use client';

import React from 'react';
import { Calendar as CalendarIcon, MapPin, Ticket, Layers } from 'lucide-react';
import { CalendarDepartureDay } from '@/lib/crm/types';
import { formatCrmDate, statusMeta } from '@/lib/crm/utils';

interface CalendarViewProps {
  departures: CalendarDepartureDay[];
  onSelectEnquiry: (id: number) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ departures, onSelectEnquiry }) => {
  return (
    <div className="space-y-4">
      <div className="crm-card p-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0A6FAE] flex items-center justify-center shrink-0">
          <Layers className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900">Expedition Batches &amp; Departure Calendar</h2>
          <p className="text-xs text-slate-500">Departures grouped by date with boys, girls &amp; couples headcount</p>
        </div>
      </div>

      {departures.length === 0 ? (
        <div className="crm-card text-center py-14 px-4">
          <CalendarIcon className="h-9 w-9 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No scheduled departures found</p>
          <p className="text-xs text-slate-500 mt-1">Travel dates from active enquiries appear here automatically.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {departures.map((day) => {
            const formattedDate = formatCrmDate(day.date, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <div key={day.date} className="crm-card p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between pb-2.5 border-b border-slate-200 mb-3 gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#0A6FAE] block font-mono">{formattedDate}</span>
                      <span className="text-[11px] text-slate-500">
                        {day.total_departures} Group{day.total_departures > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-900 font-mono block">{day.total_travelers} Travelers</span>
                      <div className="flex flex-wrap items-center gap-1 justify-end mt-1 text-[10px]">
                        <span className="px-1.5 py-px rounded bg-sky-50 text-[#0A6FAE] font-semibold">{day.boys}B</span>
                        <span className="px-1.5 py-px rounded bg-rose-50 text-rose-700 font-semibold">{day.girls}G</span>
                        <span className="px-1.5 py-px rounded bg-purple-50 text-purple-700 font-semibold">{day.couples}C</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {day.trips.map((trip) => {
                      const sm = statusMeta(trip.status);
                      return (
                        <button
                          key={trip.enquiry_id}
                          type="button"
                          onClick={() => onSelectEnquiry(trip.enquiry_id)}
                          className="w-full text-left p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-[#0A6FAE] hover:bg-sky-50/40 cursor-pointer transition text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-900 truncate font-semibold">{trip.lead_name}</span>
                            <span className={`text-[10px] font-semibold px-2 py-px rounded-full border shrink-0 ${sm.badge}`}>
                              {sm.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-600">
                            <MapPin className="h-3 w-3 text-[#0A6FAE] shrink-0" />
                            <span className="truncate">{trip.tour}</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-200/70 text-slate-500">
                            <span className="flex items-center gap-1 font-mono text-[#0A6FAE] font-medium">
                              <Ticket className="h-3 w-3" /> {trip.pnr_up || 'No PNR'}
                            </span>
                            <span className="capitalize font-medium text-amber-800 bg-amber-50 px-1.5 py-px rounded">
                              {trip.accommodation.replace('_', ' ')}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
