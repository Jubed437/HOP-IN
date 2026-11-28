import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import {
  Bike,
  Car,
  Users,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  Sparkles,
  Search,
  CheckCircle2,
  Navigation,
  ChevronRight,
  TrendingDown,
  PhoneCall,
} from 'lucide-react';
import { fetchCarpoolRides } from '../../services/api';
import { CITY_RIDE_OPTIONS, MOCK_CARPOOL_RIDES } from '../../services/mockData';
import { formatCurrency } from '../../utils/formatters';

export const LandingPage: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'city' | 'carpool'>('city');
  const [pickupInput, setPickupInput] = React.useState('Indiranagar, Bengaluru');
  const [dropoffInput, setDropoffInput] = React.useState('Whitefield Tech Park');

  return (
    <div className="flex flex-col min-h-screen">
      {/* HERO SECTION */}
      <section className="relative bg-gradient-to-b from-slate-900 via-brand-navy to-slate-950 text-white pt-12 pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Glow ambient effects */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-brand-yellow/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 left-10 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          {/* Left Hero Message */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-yellow/15 border border-brand-yellow/30 text-brand-yellow text-xs sm:text-sm font-bold">
              <Sparkles className="w-4 h-4" />
              <span>India's Unified Urban & Highway Ride Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold font-display leading-[1.1] tracking-tight">
              Beat the traffic in the city. <br />
              <span className="text-brand-yellow underline decoration-brand-yellow/40">Share the journey</span> on highways.
            </h1>

            <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
              Hop on a <strong>Rapido-style Bike or Auto</strong> for your everyday city rush, or carpool with verified drivers <strong>BlaBlaCar-style</strong> for affordable long-distance trips.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/passenger/book">
                <Button variant="primary" size="lg" className="text-base shadow-lg shadow-amber-400/20">
                  Book Urban Ride Now
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
              <Link to="/passenger/carpool">
                <Button variant="outline" size="lg" className="text-base text-white border-slate-600 hover:bg-slate-800">
                  Find Interstate Carpool
                </Button>
              </Link>
            </div>

            {/* Micro proof badges */}
            <div className="pt-6 grid grid-cols-3 gap-4 border-t border-slate-800 max-w-lg">
              <div>
                <p className="text-2xl font-bold font-display text-white">3 Mins</p>
                <p className="text-xs text-slate-400">Avg. City Pickup</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-display text-brand-yellow">₹0</p>
                <p className="text-xs text-slate-400">Hidden Fees</p>
              </div>
              <div>
                <p className="text-2xl font-bold font-display text-emerald-400">100%</p>
                <p className="text-xs text-slate-400">Govt ID Verified</p>
              </div>
            </div>
          </div>

          {/* Right Floating Booking Widget (Unified Dual Engine) */}
          <div className="lg:col-span-5">
            <Card className="bg-white/95 backdrop-blur-xl border border-white/20 shadow-2xl rounded-3xl overflow-hidden">
              {/* Tab Selector */}
              <div className="grid grid-cols-2 p-1.5 bg-slate-100 border-b border-slate-200">
                <button
                  onClick={() => setActiveTab('city')}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                    activeTab === 'city'
                      ? 'bg-brand-navy text-white shadow-md'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Bike className="w-4 h-4 text-brand-yellow" />
                  <span>City Rides</span>
                </button>
                <button
                  onClick={() => setActiveTab('carpool')}
                  className={`flex items-center justify-center gap-2 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
                    activeTab === 'carpool'
                      ? 'bg-brand-navy text-white shadow-md'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-4 h-4 text-brand-yellow" />
                  <span>Intercity Carpool</span>
                </button>
              </div>

              <CardContent className="p-6 space-y-4">
                {activeTab === 'city' ? (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                          Pickup Location
                        </label>
                        <Input
                          icon={<MapPin className="w-4 h-4 text-brand-green" />}
                          value={pickupInput}
                          onChange={(e) => setPickupInput(e.target.value)}
                          placeholder="Enter pickup point"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                          Destination
                        </label>
                        <Input
                          icon={<Navigation className="w-4 h-4 text-amber-500" />}
                          value={dropoffInput}
                          onChange={(e) => setDropoffInput(e.target.value)}
                          placeholder="Where are you hopping to?"
                        />
                      </div>
                    </div>

                    {/* Quick Mode Previews */}
                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <div className="p-2.5 rounded-xl border-2 border-brand-yellow bg-amber-50/60 text-center cursor-pointer">
                        <span className="text-xs font-bold text-slate-900 block">Bike</span>
                        <span className="text-[11px] font-semibold text-emerald-600">from ₹35</span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-slate-200 bg-white text-center cursor-pointer hover:border-slate-400">
                        <span className="text-xs font-bold text-slate-900 block">Auto</span>
                        <span className="text-[11px] font-semibold text-slate-600">from ₹50</span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-slate-200 bg-white text-center cursor-pointer hover:border-slate-400">
                        <span className="text-xs font-bold text-slate-900 block">Cab</span>
                        <span className="text-[11px] font-semibold text-slate-600">from ₹90</span>
                      </div>
                    </div>

                    <Link to="/passenger/book" className="block pt-2">
                      <Button variant="primary" className="w-full h-12 text-base font-bold shadow-md shadow-amber-400/20">
                        See Available Rides & Fares
                      </Button>
                    </Link>
                  </>
                ) : (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                          Departure City
                        </label>
                        <Input
                          icon={<MapPin className="w-4 h-4 text-brand-navy" />}
                          defaultValue="Bengaluru, Karnataka"
                          placeholder="Leaving from..."
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                          Destination City
                        </label>
                        <Input
                          icon={<Navigation className="w-4 h-4 text-amber-500" />}
                          defaultValue="Mysuru, Karnataka"
                          placeholder="Going to..."
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                            Date
                          </label>
                          <Input type="date" defaultValue={new Date().toISOString().split('T')[0]} />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                            Seats
                          </label>
                          <Input type="number" min="1" max="4" defaultValue="1" />
                        </div>
                      </div>
                    </div>

                    <Link to="/passenger/carpool" className="block pt-2">
                      <Button variant="default" className="w-full h-12 text-base font-bold bg-brand-navy hover:bg-slate-800">
                        Search Shared Rides
                      </Button>
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* MOBILITY CATEGORIES SHOWCASE */}
      <section className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
            <Badge variant="yellow">Dual Mobility System</Badge>
            <h2 className="text-3xl font-extrabold font-display text-brand-navy tracking-tight">
              One App. Every Transportation Need.
            </h2>
            <p className="text-slate-600 text-sm">
              Whether you need to slice through morning office rush or travel across cities for the weekend, GOHOP has you covered.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {CITY_RIDE_OPTIONS.map((option) => (
              <Card key={option.id} className="hover:shadow-lg transition-all duration-200 border-slate-200 group">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 text-brand-navy flex items-center justify-center font-bold text-xl border border-amber-200/80">
                      {option.id === 'bike' && '🏍️'}
                      {option.id === 'auto' && '🛺'}
                      {option.id === 'cab_economy' && '🚗'}
                      {option.id === 'cab_premium' && '🚘'}
                    </div>
                    {option.tag && (
                      <Badge variant="yellow" className="text-[10px]">
                        {option.tag}
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-lg text-brand-navy">{option.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{option.description}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Starts at</span>
                    <span className="font-extrabold text-base text-brand-navy">{formatCurrency(option.basePrice)}</span>
                  </div>

                  <Link to="/passenger/book" className="block pt-1">
                    <Button variant="outline" size="sm" className="w-full justify-between font-semibold group-hover:bg-brand-yellow group-hover:text-brand-navy group-hover:border-brand-yellow">
                      <span>Book Instant</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR INTERCITY ROUTES (BlaBlaCar Style) */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <Badge variant="success">Highway Carpool</Badge>
              <h2 className="text-3xl font-extrabold font-display text-brand-navy tracking-tight mt-2">
                Popular Verified Carpool Routes
              </h2>
              <p className="text-slate-600 text-sm mt-1">
                Travel comfortably in private cars at a fraction of regular bus or flight costs.
              </p>
            </div>
            <Link to="/passenger/carpool">
              <Button variant="outline" className="font-bold">
                View All Available Highway Rides →
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MOCK_CARPOOL_RIDES.map((ride) => (
              <Card key={ride.id} className="border-slate-200 hover:shadow-md transition-shadow">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={ride.driverAvatar}
                        alt={ride.driverName}
                        className="w-10 h-10 rounded-full object-cover border border-slate-200"
                      />
                      <div>
                        <h4 className="font-bold text-sm text-brand-navy leading-none">{ride.driverName}</h4>
                        <span className="text-[11px] text-amber-600 font-semibold">★ {ride.driverRating} Verified</span>
                      </div>
                    </div>
                    <span className="text-xl font-extrabold text-brand-navy">
                      {formatCurrency(ride.pricePerSeat)}
                      <span className="text-xs font-normal text-slate-500">/seat</span>
                    </span>
                  </div>

                  <div className="space-y-2 py-2 border-y border-slate-100">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span>{ride.origin.city}</span>
                      <span className="text-slate-400 font-normal">({ride.origin.address})</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span>{ride.destination.city}</span>
                      <span className="text-slate-400 font-normal">({ride.destination.address})</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {ride.departureTime}
                    </span>
                    <Badge variant="yellow" className="text-[10px]">
                      {ride.availableSeats} seats left
                    </Badge>
                  </div>

                  <Link to="/passenger/carpool" className="block">
                    <Button variant="secondary" size="sm" className="w-full font-bold">
                      Select This Ride
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* DRIVER PARTNER CTA */}
      <section className="bg-brand-navy text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 border border-slate-700/80 rounded-3xl p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-4 max-w-xl">
              <Badge variant="yellow" className="text-xs uppercase tracking-wider">
                Partner with GOHOP
              </Badge>
              <h3 className="text-3xl font-extrabold font-display">
                Have a bike, auto, or driving out of town? Earn on every trip.
              </h3>
              <p className="text-slate-300 text-sm leading-relaxed">
                Whether you want daily full-time pilot earnings with zero commission or simply want to cover your weekend highway fuel costs with co-passengers.
              </p>
              <div className="flex items-center gap-6 pt-2 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-brand-green" /> Daily Instant Payouts
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-brand-green" /> Free ₹5 Lakh Accidental Cover
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/driver">
                <Button variant="primary" size="lg" className="font-bold w-full sm:w-auto">
                  Register as Driver Partner
                </Button>
              </Link>
              <Link to="/driver/offer-ride">
                <Button variant="outline" size="lg" className="border-slate-600 text-white hover:bg-slate-800 w-full sm:w-auto">
                  Publish Highway Route
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
