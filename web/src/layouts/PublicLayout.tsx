import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '../components/common/BrandLogo';
import { Button } from '../components/ui/button';
import { useAuthStore } from '../stores/useAuthStore';
import {
  Compass,
  ShieldCheck,
  HelpCircle,
  Car,
  UserCheck,
  ChevronRight,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  Menu,
  X,
} from 'lucide-react';

export const PublicLayout: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const location = useLocation();
  const { user } = useAuthStore();

  const navLinks = [
    { label: 'City Rides', path: '/passenger/book' },
    { label: 'Carpooling', path: '/passenger/carpool' },
    { label: 'Drive & Earn', path: '/driver' },
    { label: 'Safety & Trust', path: '/safety' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Top Mobility Notice Banner */}
      <div className="bg-brand-navy text-slate-300 text-xs py-2 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 bg-brand-yellow/15 text-brand-yellow px-2 py-0.5 rounded font-semibold text-[11px]">
              🚀 Now Live
            </span>
            <span>All-in-one Urban Bike, Auto & Interstate Carpool rides across India</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium">
            <div className="hidden sm:flex items-center gap-2 text-slate-400">
              {user ? (
                <span className="text-white">Signed in as {user.name}</span>
              ) : (
                <>
                  <Link to="/auth/login" className="text-white hover:text-brand-yellow">Sign in</Link>
                  <Link to="/auth/register" className="hover:text-brand-yellow">Create account</Link>
                </>
              )}
            </div>
            <Link to="/safety" className="hover:text-white flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-brand-green" /> 24x7 Safety
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <BrandLogo size="md" showTagline />
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => {
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-slate-100 text-brand-navy'
                        : 'text-slate-600 hover:text-brand-navy hover:bg-slate-50'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <Link to="/passenger">
              <Button variant="outline" size="sm" className="font-bold">
                Passenger Hub
              </Button>
            </Link>
            <Link to="/driver">
              <Button variant="secondary" size="sm" className="font-bold border-brand-yellow/30 bg-amber-50 text-amber-900 hover:bg-amber-100">
                <Car className="w-4 h-4 mr-1.5 text-amber-600" />
                Driver Partner
              </Button>
            </Link>
            <Link to="/auth/login">
              <Button variant="primary" size="sm" className="flex items-center gap-1">
                <span>Sign In</span>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          {/* Mobile menu trigger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 py-4 space-y-3">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <Link to="/passenger" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="outline" className="w-full justify-center">Passenger Dashboard</Button>
              </Link>
              <Link to="/driver" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="secondary" className="w-full justify-center">Driver Dashboard</Button>
              </Link>
              <Link to="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" className="w-full justify-center">Sign In</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Professional Mobility Platform Footer */}
      <footer className="bg-brand-navy text-slate-300 pt-16 pb-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
            <div className="md:col-span-2 space-y-4">
              <BrandLogo variant="light" size="lg" />
              <p className="text-slate-400 text-sm max-w-sm leading-relaxed">
                India's next-generation multimodal mobility network. Quick city bike & auto rides for rapid commutes, and verified peer-to-peer carpools for intercity adventures.
              </p>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4 text-brand-green" /> 100% ID Verified
                </span>
                <span>•</span>
                <span>Zero Commission Surge</span>
                <span>•</span>
                <span>24x7 SOS Assist</span>
              </div>
            </div>

            <div>
              <h4 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider font-display">City Mobility</h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link to="/passenger/book" className="hover:text-brand-yellow transition-colors">Bike Taxi</Link></li>
                <li><Link to="/passenger/book" className="hover:text-brand-yellow transition-colors">Auto Rickshaw</Link></li>
                <li><Link to="/passenger/book" className="hover:text-brand-yellow transition-colors">Mini & Prime Cabs</Link></li>
                <li><Link to="/passenger/book" className="hover:text-brand-yellow transition-colors">Airport Transfers</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider font-display">Carpool & Travel</h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link to="/passenger/carpool" className="hover:text-brand-yellow transition-colors">Find a Carpool</Link></li>
                <li><Link to="/driver" className="hover:text-brand-yellow transition-colors">Offer a Ride</Link></li>
                <li><Link to="/safety" className="hover:text-brand-yellow transition-colors">Lady Passenger Filter</Link></li>
                <li><Link to="/passenger/carpool" className="hover:text-brand-yellow transition-colors">Popular Highway Routes</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider font-display">Dashboards</h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link to="/passenger" className="hover:text-brand-yellow transition-colors">Passenger Portal</Link></li>
                <li><Link to="/driver" className="hover:text-brand-yellow transition-colors">Driver Partner Hub</Link></li>
                <li><Link to="/admin" className="hover:text-brand-yellow transition-colors">Operations & Admin</Link></li>
                <li><Link to="/auth/login" className="hover:text-brand-yellow transition-colors">Account Access</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} GOHOP Mobility Technologies Inc. Frontend Platform.</p>
            <div className="flex items-center gap-6">
              <Link to="/safety" className="hover:text-slate-300">Privacy Policy</Link>
              <Link to="/safety" className="hover:text-slate-300">Terms of Service</Link>
              <Link to="/safety" className="hover:text-slate-300">Community Safety Standards</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
