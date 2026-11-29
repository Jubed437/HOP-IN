import React from 'react';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { useCarpoolStore } from '../../stores/useCarpoolStore';
import { fetchCarpoolRides } from '../../services/api';
import { subscribeToCarpoolSearch } from '../../services/realtime';
import { CarpoolRide } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  Users,
  Search,
  Filter,
  Clock,
  ShieldCheck,
  Check,
  Volume2,
  Calendar,
  MapPin,
  Navigation,
} from 'lucide-react';

export const CarpoolSearchPage: React.FC = () => {
  const { fromCity, toCity, date, seats, instantBookingOnly, setFilter } = useCarpoolStore();
  const [rides, setRides] = React.useState<CarpoolRide[]>([]);
  const [selectedRide, setSelectedRide] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [realtimeError, setRealtimeError] = React.useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = React.useState(false);

  React.useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    const params = { from_city: fromCity, to_city: toCity };

    const refresh = async () => {
      try {
        const data = await fetchCarpoolRides({
          ...params,
          seats,
          instant_only: instantBookingOnly,
        });
        if (!disposed) {
          setRides(data);
          setError(null);
        }
      } catch (e) {
        if (!disposed) {
          setError(e instanceof Error ? e.message : 'Failed to load carpool rides');
        }
      } finally {
        if (!disposed) {
          setLoading(false);
        }
      }
    };

    const timer = window.setTimeout(() => {
      void (async () => {
        await refresh();
        if (disposed) return;
        try {
          unsubscribe = await subscribeToCarpoolSearch(
            params,
            () => { void refresh(); },
            (subscriptionError) => {
              setRealtimeConnected(false);
              setRealtimeError(subscriptionError.message);
            },
          );
          if (!disposed) {
            setRealtimeConnected(true);
            setRealtimeError(null);
          } else {
            unsubscribe();
          }
        } catch (subscriptionError) {
          if (!disposed) {
            setRealtimeConnected(false);
            setRealtimeError(
              subscriptionError instanceof Error
                ? subscriptionError.message
                : 'Could not connect live ride updates',
            );
          }
        }
      })();
    }, 250);

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, [fromCity, toCity, seats, instantBookingOnly]);

  const filteredRides = rides.filter((ride) => {
    if (instantBookingOnly && !ride.instantBooking) return false;
    // additional client‑side filters can be added here (city, date, seats)
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Search Bar (BlaBlaCar Style) */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Leaving From
              </label>
              <Input
                icon={<MapPin className="w-4 h-4 text-emerald-600" />}
                value={fromCity}
                onChange={(e) => setFilter('fromCity', e.target.value)}
                placeholder="City or hub"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Going To
              </label>
              <Input
                icon={<Navigation className="w-4 h-4 text-amber-500" />}
                value={toCity}
                onChange={(e) => setFilter('toCity', e.target.value)}
                placeholder="Destination city"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                Departure Date
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setFilter('date', e.target.value)}
              />
            </div>

            <div>
              <Button variant="primary" className="w-full h-11 font-bold shadow-md shadow-amber-400/20">
                <Search className="w-4 h-4 mr-2" />
                Find Carpools
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Grid: Filters + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Filter Column */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="border-slate-200">
            <CardContent className="p-5 space-y-4">
              <h3 className="font-bold text-sm text-brand-navy flex items-center gap-2">
                <Filter className="w-4 h-4" /> Filters
              </h3>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="text-xs font-semibold text-slate-600 block">Seat Requirements</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setFilter('seats', num)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        seats === num
                          ? 'bg-brand-navy text-white border-brand-navy'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={instantBookingOnly}
                    onChange={(e) => setFilter('instantBookingOnly', e.target.checked)}
                    className="rounded text-brand-yellow focus:ring-brand-yellow"
                  />
                  <span>Instant Booking Only</span>
                </label>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Carpool Cards */}
        <div className="lg:col-span-9 space-y-4">
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {loading && <p className="text-sm text-slate-500">Loading available carpools…</p>}
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span>Showing {filteredRides.length} available highway carpools</span>
            <span className="font-semibold text-slate-700">Sort by: Earliest Departure</span>
          </div>
          <p aria-live="polite" className={`text-xs ${realtimeConnected ? 'text-emerald-700' : 'text-slate-500'}`}>
            {realtimeConnected ? 'Live ride updates connected' : 'Live ride updates unavailable'}
            {realtimeError ? `: ${realtimeError}` : ''}
          </p>

          {filteredRides.map((ride) => (
            <Card
              key={ride.id}
              className={`border transition-all hover:shadow-md ${
                selectedRide === ride.id ? 'border-brand-yellow ring-2 ring-brand-yellow/30' : 'border-slate-200'
              }`}
            >
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <img
                      src={ride.driverAvatar}
                      alt={ride.driverName}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 shadow-sm"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base text-brand-navy">{ride.driverName}</h4>
                        <Badge variant="success" className="text-[10px] py-0">
                          ID Verified
                        </Badge>
                      </div>
                      <p className="text-xs text-amber-600 font-semibold">
                        ★ {ride.driverRating} rating • {ride.driverTotalRides} shared rides
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-brand-navy">
                      {formatCurrency(ride.pricePerSeat)}
                    </span>
                    <span className="text-xs text-slate-500 block">per seat</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{ride.departureTime}</p>
                        <p className="text-xs text-slate-600">{ride.origin.city} ({ride.origin.address})</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{ride.estimatedArrival}</p>
                        <p className="text-xs text-slate-600">{ride.destination.city} ({ride.destination.address})</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between space-y-2 text-xs">
                    <div>
                      <span className="text-slate-500">Vehicle:</span>
                      <p className="font-bold text-slate-800">{ride.carModel} ({ride.carPlateNumber})</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ride.amenities.map((amenity) => (
                        <span key={amenity} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] uppercase font-bold">
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-brand-green">
                    ✓ {ride.availableSeats} of {ride.totalSeats} seats remaining
                  </span>

                  <Button
                    variant={selectedRide === ride.id ? 'success' : 'primary'}
                    size="sm"
                    onClick={() => setSelectedRide(ride.id)}
                    className="font-bold"
                  >
                    {selectedRide === ride.id ? 'Seat Reserved!' : 'Book This Seat'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
