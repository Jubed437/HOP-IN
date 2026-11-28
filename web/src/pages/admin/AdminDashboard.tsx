import React from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { MOCK_ADMIN_STATS } from '../../services/mockData';
import { fetchAdminOverview } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';
import {
  Users,
  Activity,
  ShieldCheck,
  TrendingUp,
  MapPin,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold font-display text-slate-900">GOHOP Platform Operations</h2>
        <p className="text-xs text-slate-500">Real-time mobility telemetry across urban fleet and highway carpools.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <span className="text-xs text-slate-500 font-bold uppercase">Active Rides Now</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-brand-navy">1,482</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-[11px] text-slate-500 mt-1">1,024 Bikes • 340 Autos • 118 Carpools</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <span className="text-xs text-slate-500 font-bold uppercase">Today's Completed Trips</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-brand-navy">18,450</span>
            </div>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">99.8% Successful Completion</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <span className="text-xs text-slate-500 font-bold uppercase">Active Drivers On Duty</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-brand-navy">3,290</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Across 14 major metros</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <span className="text-xs text-slate-500 font-bold uppercase">Gross Platform GMV Today</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-extrabold text-emerald-600">
                {formatCurrency(MOCK_ADMIN_STATS.grossRevenueToday)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Zero surge policy active</p>
          </CardContent>
        </Card>
      </div>

      {/* Live System Logs & Fleet Status */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <h3 className="font-bold text-base text-slate-900 font-display">Live Dispatch Telemetry</h3>
          <div className="space-y-3">
            {[
              { time: '1 min ago', event: 'Carpool ride booked: Bengaluru → Mysuru (KA 03 MN 4591)', status: 'Success' },
              { time: '3 mins ago', event: 'Urban Bike dispatched: Indiranagar → Koramangala (Pilot: Vikram S.)', status: 'In Transit' },
              { time: '5 mins ago', event: 'Pilot Aadhaar verification approved (Pilot ID: #DRV-8941)', status: 'Verified' },
            ].map((log, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-400">{log.time}</span>
                  <span className="font-medium text-slate-800">{log.event}</span>
                </div>
                <Badge variant="success" className="text-[10px]">{log.status}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
