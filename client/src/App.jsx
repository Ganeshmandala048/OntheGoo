import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BadgeCheck,
  Bike,
  Car,
  ChevronRight,
  Compass,
  Download,
  Headphones,
  History,
  KeyRound,
  LocateFixed,
  LogOut,
  MapPin,
  Navigation,
  PlusCircle,
  Route,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest, connectRealtime, getToken, setToken } from './api';
import RideMap from './components/RideMap';
import AuthModal from './components/AuthModal';
import LiveRideSheet from './components/LiveRideSheet';
import OfferRideForm from './components/OfferRideForm';
import LocationSelect from './components/LocationSelect';
import UpiPaymentModal from './components/UpiPaymentModal';
import SupportChatPanel from './components/SupportChatPanel';
import WalletPanel from './components/WalletPanel';

function formatEta(minutes) {
  if (!minutes || minutes < 60) return `${minutes || 0} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins ? `${hrs}h ${mins}m` : `${hrs}h`;
}

const VEHICLE_FILTERS = [
  { id: 'all', label: 'All', icon: Users },
  { id: 'bike', label: 'Bike', icon: Bike },
  { id: 'car', label: 'Car', icon: Car },
  { id: 'cab', label: 'Cab', icon: Car },
];

export default function App() {
  const [cities, setCities] = useState({});
  const [intercityLocations, setIntercityLocations] = useState([]);
  const [tripScope, setTripScope] = useState('local'); // 'local' | 'intercity'
  const [city, setCity] = useState('Hyderabad');
  const [pickup, setPickup] = useState(null);
  const [drop, setDrop] = useState(null);
  const [mapPickMode, setMapPickMode] = useState(null); // 'pickup' | 'drop' | null

  const [tab, setTab] = useState('explore'); // 'explore' | 'trips' | 'support' | 'safety'
  const [shareMode, setShareMode] = useState('find'); // 'find' | 'offer'
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [womenOnly, setWomenOnly] = useState(false);

  const [rides, setRides] = useState([]);
  const [selectedRide, setSelectedRide] = useState(null);
  const [estimates, setEstimates] = useState([]);
  const [distanceKm, setDistanceKm] = useState(0);

  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [guestBrowse, setGuestBrowse] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const [myTrips, setMyTrips] = useState({ joined: [], hosted: [] });
  const [activeBooking, setActiveBooking] = useState(null);
  const [realtimeTick, setRealtimeTick] = useState(0);
  const [banner, setBanner] = useState('');

  // UPI Payment Modal state
  const [checkoutRide, setCheckoutRide] = useState(null);
  const [paying, setPaying] = useState(false);

  const [installPrompt, setInstallPrompt] = useState(null);
  const [profileForm, setProfileForm] = useState({ name: '', sosContact: '', bio: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [googleMapsKey, setGoogleMapsKey] = useState(
    () => localStorage.getItem('onthego_gmaps_key') || ''
  );
  const [gmapsDraft, setGmapsDraft] = useState(
    () => localStorage.getItem('onthego_gmaps_key') || ''
  );

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  useEffect(() => {
    apiRequest('/api/cities')
      .then((res) => {
        const cityMap = res.cities || {};
        setCities(cityMap);
        setIntercityLocations(res.intercityLocations || []);
      })
      .catch(() => {});

    const token = getToken();
    if (token) {
      apiRequest('/api/auth/me')
        .then((res) => setCurrentUser(res.user))
        .catch(() => setToken(null))
        .finally(() => setAuthChecked(true));
    } else {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      setProfileForm({
        name: currentUser.name || '',
        sosContact: currentUser.sosContact || '',
        bio: currentUser.bio || '',
      });
    }
  }, [currentUser]);

  useEffect(() => {
    const disconnect = connectRealtime((msg) => {
      if (['ride_created', 'ride_updated', 'booking_updated', 'chat_message'].includes(msg.event)) {
        setRealtimeTick((t) => t + 1);
      }
    });
    return disconnect;
  }, []);

  const fetchRides = useCallback(() => {
    const params = new URLSearchParams();
    params.set('scope', tripScope);
    if (tripScope === 'local') {
      params.set('city', city);
    }
    if (vehicleFilter !== 'all') params.set('vehicleType', vehicleFilter);
    if (womenOnly) params.set('genderPref', 'female_preferred');
    if (pickup?.lat && drop?.lat) {
      params.set('pickupLat', String(pickup.lat));
      params.set('pickupLng', String(pickup.lng));
      params.set('dropLat', String(drop.lat));
      params.set('dropLng', String(drop.lng));
    }

    apiRequest(`/api/rides?${params.toString()}`)
      .then((res) => {
        setRides(res.rides || []);
        setSelectedRide(res.rides?.[0] || null);
      })
      .catch(() => {});
  }, [tripScope, city, vehicleFilter, womenOnly, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  useEffect(() => {
    fetchRides();
  }, [fetchRides, realtimeTick]);

  useEffect(() => {
    if (!pickup?.lat || !drop?.lat) {
      setEstimates([]);
      setDistanceKm(0);
      return;
    }
    apiRequest(
      `/api/estimate?pickupLat=${pickup.lat}&pickupLng=${pickup.lng}&dropLat=${drop.lat}&dropLng=${drop.lng}`
    )
      .then((res) => {
        setEstimates(res.estimates || []);
        setDistanceKm(res.distanceKm || 0);
      })
      .catch(() => {});
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  const fetchMyTrips = useCallback(() => {
    if (!currentUser) return;
    apiRequest('/api/my-trips')
      .then((res) => {
        setMyTrips({ joined: res.joined || [], hosted: res.hosted || [] });
        const ongoing = (res.joined || []).find(
          (b) => b.status === 'confirmed' || b.status === 'picked_up'
        );
        if (ongoing && !activeBooking) {
          setActiveBooking(ongoing);
        }
      })
      .catch(() => {});
  }, [currentUser?.id]);

  useEffect(() => {
    fetchMyTrips();
  }, [fetchMyTrips, realtimeTick]);

  const currentCityObj = cities[city] || { center: [17.4126, 78.4400], hubs: [] };
  const hubs = currentCityObj.hubs || [];
  const activeLocations = tripScope === 'intercity' ? intercityLocations : hubs;

  const handleCityChange = (newCity) => {
    setCity(newCity);
    setTripScope('local');
    setSelectedRide(null);
    setPickup(null);
    setDrop(null);
  };

  const handleScopeChange = (newScope) => {
    setTripScope(newScope);
    setSelectedRide(null);
    setPickup(null);
    setDrop(null);
  };

  const handleSwapRoute = () => {
    const prevP = pickup;
    setPickup(drop);
    setDrop(prevP);
  };

  const handleUseGPS = () => {
    if (!navigator.geolocation) {
      setBanner('Geolocation is not supported on this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickup({
          name: 'My Current Location',
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setBanner('Pickup set to your live GPS coordinates.');
        setTimeout(() => setBanner(''), 3000);
      },
      () => {
        setBanner('Location permission denied — pick a Telangana hub or pin on the map.');
        setTimeout(() => setBanner(''), 3500);
      }
    );
  };

  const handleMapPick = useCallback(
    (coords) => {
      if (mapPickMode === 'pickup') {
        setPickup({ name: `Pinned Pickup (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`, ...coords });
      } else if (mapPickMode === 'drop') {
        setDrop({ name: `Pinned Drop (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`, ...coords });
      }
      setMapPickMode(null);
    },
    [mapPickMode]
  );

  const openUpiCheckout = (ride) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    setCheckoutRide(ride);
  };

  const handleConfirmUpiAndJoin = async (paymentInfo) => {
    if (!checkoutRide) return;
    const ride = checkoutRide;
    setPaying(true);
    setBanner('');
    try {
      const res = await apiRequest(`/api/rides/${ride.id}/join`, {
        method: 'POST',
        body: JSON.stringify({
          seats: 1,
          pickupName: pickup?.name || ride.pickupName,
          dropName: drop?.name || ride.dropName,
          paymentMethod: paymentInfo.paymentMethod,
          paymentApp: paymentInfo.paymentApp,
          upiId: paymentInfo.upiId,
          paymentStatus: 'paid',
        }),
      });

      const fullBooking = {
        ...res.booking,
        pickupLat: ride.pickupLat,
        pickupLng: ride.pickupLng,
        dropLat: ride.dropLat,
        dropLng: ride.dropLng,
        vehicleModel: ride.vehicleModel,
        vehiclePlate: ride.vehiclePlate,
        vehicleType: ride.vehicleType,
        host: ride.host,
      };
      if (res.user) setCurrentUser(res.user);
      setCheckoutRide(null);
      setActiveBooking(fullBooking);
      setBanner(
        `Paid ₹${res.booking.paidFare} via ${res.booking.paymentApp}! Saved ₹${res.booking.savingsAmount} (15%+ off).`
      );
      fetchRides();
      fetchMyTrips();
    } catch (err) {
      setBanner(err.message);
    } finally {
      setPaying(false);
    }
  };

  const handleInstallPWA = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } else {
      setBanner('Tip: In Chrome/Android tap Menu (⋮) → "Add to Home Screen" to install On the Goo as a mobile app!');
      setTimeout(() => setBanner(''), 5000);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      setCurrentUser(res.user);
      setBanner('Safety & profile preferences updated!');
      setTimeout(() => setBanner(''), 3000);
    } catch (err) {
      setBanner(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveGoogleKey = (e) => {
    e.preventDefault();
    const cleaned = gmapsDraft.trim();
    if (cleaned) {
      localStorage.setItem('onthego_gmaps_key', cleaned);
    } else {
      localStorage.removeItem('onthego_gmaps_key');
    }
    setGoogleMapsKey(cleaned);
    setBanner(cleaned ? 'Google Maps JS API key saved!' : 'Cleared custom Google Maps API key.');
    setTimeout(() => setBanner(''), 3000);
  };

  const activeEstimate = useMemo(() => {
    if (!estimates.length) return null;
    if (vehicleFilter !== 'all') {
      return estimates.find((e) => e.vehicleType === vehicleFilter) || estimates[0];
    }
    return estimates.find((e) => e.vehicleType === 'car') || estimates[0];
  }, [estimates, vehicleFilter]);

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#F4F7FB] text-[#0F295C]">
        <img src="/icon.svg" alt="On the Goo" className="h-14 w-14 rounded-2xl shadow-md mb-3" />
        <p className="text-sm font-bold">Loading On the Goo...</p>
      </div>
    );
  }

  if (!currentUser && !guestBrowse) {
    return (
      <AuthModal
        fullScreen
        open
        onClose={() => setGuestBrowse(true)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setGuestBrowse(false);
          fetchMyTrips();
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full flex-col bg-[#F4F7FB] text-slate-900 overflow-hidden">
      {/* Crisp White & Navy Top Header */}
      <header className="z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="On the Goo" className="h-9 w-9 rounded-xl shadow-sm" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#0F295C]">
                On the Goo
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F295C] border border-blue-200">
                <Sparkles className="w-3 h-3 text-[#2563EB]" />
                TELANGANA · 15% LESS THAN OLA / UBER / RAPIDO
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Telangana peer-to-peer co-rider sharing · UPI & Support ready
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={city}
            onChange={(e) => handleCityChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0F295C] outline-none focus:border-[#2563EB]"
          >
            {Object.keys(cities).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTab('wallet')}
            className="flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-extrabold text-[#0F295C] hover:bg-blue-100 transition"
            title="On the Goo Wallet"
          >
            <Wallet className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>₹{currentUser?.walletBalanceInr || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('support')}
            className="hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-[#0F295C] hover:border-[#2563EB] transition"
            title="24x7 Customer Support Chat"
          >
            <Headphones className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Support</span>
          </button>

          <button
            type="button"
            onClick={handleInstallPWA}
            className="hidden md:flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0F295C] hover:bg-blue-100 transition"
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
            Get App
          </button>

          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold shadow-2xs hover:border-[#2563EB] transition"
          >
            {currentUser ? (
              <>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F295C] text-[11px] font-bold text-white">
                  {currentUser.name.charAt(0)}
                </span>
                <span className="hidden sm:inline max-w-[90px] truncate text-[#0F295C] font-bold">
                  {currentUser.name.split(' ')[0]}
                </span>
              </>
            ) : (
              <span className="text-[#0F295C] font-bold">Sign In</span>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="relative flex flex-1 flex-col lg:flex-row overflow-hidden">
        {/* Desktop Navy & White Left Navigation Rail */}
        <aside className="hidden lg:flex w-20 flex-col items-center justify-between border-r border-slate-200 bg-white py-5">
          <div className="flex flex-col gap-2.5">
            {[
              { id: 'explore', label: 'Share', icon: Compass },
              { id: 'trips', label: 'Trips', icon: History },
              { id: 'wallet', label: 'Wallet', icon: Wallet },
              { id: 'support', label: 'Support', icon: Headphones },
              { id: 'safety', label: 'Safety', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex flex-col items-center gap-1 rounded-2xl px-3 py-2.5 text-[11px] font-bold transition ${
                    active
                      ? 'bg-[#0F295C] text-white shadow-md shadow-blue-900/15'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-[#0F295C]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {currentUser && (
            <button
              type="button"
              onClick={() => setTab('wallet')}
              className="flex flex-col items-center gap-1 rounded-2xl bg-blue-50 px-2.5 py-2 text-center border border-blue-100 hover:border-[#2563EB] transition"
            >
              <Wallet className="w-4 h-4 text-[#2563EB]" />
              <span className="text-[10px] font-medium text-slate-500">Wallet</span>
              <span className="text-xs font-extrabold text-[#0F295C]">
                ₹{currentUser.walletBalanceInr || 0}
              </span>
            </button>
          )}
        </aside>

        {/* Map Canvas (Google Maps + Co-Rider Pins) */}
        <div className="relative h-[38vh] min-h-[230px] w-full lg:order-2 lg:h-full lg:flex-1">
          <RideMap
            center={currentCityObj.center}
            pickup={pickup}
            drop={drop}
            rides={rides}
            selectedRide={selectedRide}
            onSelectRide={(r) => {
              setSelectedRide(r);
              setTab('explore');
              setShareMode('find');
            }}
            mapPickMode={mapPickMode}
            onMapPick={handleMapPick}
            activeBooking={activeBooking}
            googleMapsKey={googleMapsKey}
          />
        </div>

        {/* Bright White Control Deck / Mobile Sheet */}
        <section className="relative z-20 flex flex-1 flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-xl lg:order-1 lg:w-[455px] lg:flex-none lg:rounded-none lg:border-t-0 lg:border-r lg:shadow-none">
          <div className="flex-1 overflow-y-auto p-4 pb-24 lg:pb-6 space-y-4">
            {banner && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-[#0F295C]">
                {banner}
              </div>
            )}

            {/* TAB 1: EXPLORE / SHARE RIDE */}
            {tab === 'explore' && (
              <>
                {activeBooking ? (
                  <LiveRideSheet
                    booking={activeBooking}
                    currentUser={currentUser}
                    realtimeTick={realtimeTick}
                    onStatusUpdated={(newStatus, updatedUser) => {
                      setActiveBooking((prev) => (prev ? { ...prev, status: newStatus } : null));
                      if (updatedUser) setCurrentUser(updatedUser);
                      fetchMyTrips();
                      fetchRides();
                    }}
                    onClose={() => {
                      setActiveBooking(null);
                      fetchMyTrips();
                    }}
                  />
                ) : (
                  <>
                    {/* Scope Switcher: Within City vs Telangana Districts */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => handleScopeChange('local')}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition ${
                          tripScope === 'local'
                            ? 'bg-white text-[#0F295C] shadow-xs'
                            : 'text-slate-600 hover:text-[#0F295C]'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#2563EB]" />
                        Within {city}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleScopeChange('intercity')}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition ${
                          tripScope === 'intercity'
                            ? 'bg-white text-[#0F295C] shadow-xs'
                            : 'text-slate-600 hover:text-[#0F295C]'
                        }`}
                      >
                        <Route className="w-3.5 h-3.5 text-[#EA580C]" />
                        Telangana Districts
                      </button>
                    </div>

                    {/* Mode Switcher: Find Co-Rider vs Offer Your Ride */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShareMode('find')}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                          shareMode === 'find'
                            ? 'bg-[#0F295C] text-white shadow-sm'
                            : 'text-slate-600 hover:text-[#0F295C]'
                        }`}
                      >
                        <Users className="w-4 h-4" />
                        Find a Co-Rider
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareMode('offer')}
                        className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
                          shareMode === 'offer'
                            ? 'bg-[#0F295C] text-white shadow-sm'
                            : 'text-slate-600 hover:text-[#0F295C]'
                        }`}
                      >
                        <PlusCircle className="w-4 h-4" />
                        Offer Your Ride
                      </button>
                    </div>

                    {shareMode === 'offer' ? (
                      <OfferRideForm
                        city={city}
                        center={currentCityObj.center}
                        tripScope={tripScope}
                        locations={activeLocations}
                        pickup={pickup}
                        drop={drop}
                        onSetPickup={setPickup}
                        onSetDrop={setDrop}
                        onPickOnMap={(m) => setMapPickMode(m)}
                        currentUser={currentUser}
                        onRequireAuth={() => setAuthOpen(true)}
                        onRidePublished={(newRide) => {
                          setShareMode('find');
                          setSelectedRide(newRide);
                          setBanner('Your shared ride is now live for Telangana co-riders heading the same way!');
                          fetchRides();
                          fetchMyTrips();
                        }}
                      />
                    ) : (
                      <>
                        {/* Route Search Card (Manual Typing + Suggestions) */}
                        <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0F295C]" />
                            <LocationSelect
                              ariaLabel="Pickup location"
                              value={pickup}
                              locations={activeLocations}
                              tripScope={tripScope}
                              fallbackCenter={currentCityObj.center}
                              placeholder={
                                tripScope === 'intercity'
                                  ? 'From: Type origin district or city'
                                  : 'From: Type pickup location'
                              }
                              onSelect={setPickup}
                            />
                            <button
                              type="button"
                              onClick={handleUseGPS}
                              title="Use GPS location"
                              className="rounded-lg bg-white border border-slate-200 p-1.5 text-[#2563EB] hover:border-[#2563EB]"
                            >
                              <LocateFixed className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setMapPickMode('pickup')}
                              title="Pin pickup on map"
                              className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-[#0F295C] hover:border-[#2563EB]"
                            >
                              Pin
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="h-px flex-1 bg-slate-200" />
                            <button
                              type="button"
                              onClick={handleSwapRoute}
                              className="rounded-full border border-slate-200 bg-white p-1 text-slate-600 hover:text-[#2563EB] shadow-2xs transition"
                              title="Swap pickup and destination"
                            >
                              <ArrowUpDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#EA580C]" />
                            <LocationSelect
                              ariaLabel="Destination location"
                              value={drop}
                              locations={activeLocations}
                              tripScope={tripScope}
                              fallbackCenter={currentCityObj.center}
                              placeholder={
                                tripScope === 'intercity'
                                  ? 'To: Type destination district or city'
                                  : 'To: Type destination location'
                              }
                              onSelect={setDrop}
                            />
                            <button
                              type="button"
                              onClick={() => setMapPickMode('drop')}
                              title="Pin destination on map"
                              className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-[#EA580C] hover:border-[#EA580C]"
                            >
                              Pin
                            </button>
                          </div>
                        </div>

                        {/* Live 15% Price Advantage Card */}
                        {activeEstimate && (
                          <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-gradient-to-r from-[#0F295C] to-[#1E3A8A] px-4 py-3 text-white shadow-md">
                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200">
                                {distanceKm} km · {formatEta(activeEstimate.etaMinutes)} · {activeEstimate.competitorName} vs Us
                              </div>
                              <div className="mt-0.5 flex items-baseline gap-2">
                                <span className="text-base font-extrabold text-white">
                                  On the Goo: ₹{activeEstimate.onTheGoFare}
                                </span>
                                <span className="text-xs text-blue-200 line-through">
                                  ₹{activeEstimate.competitorFare}
                                </span>
                              </div>
                            </div>
                            <span className="rounded-xl bg-amber-400 px-2.5 py-1 text-xs font-extrabold text-[#0F295C]">
                              -{activeEstimate.discountPercent}% OFF
                            </span>
                          </div>
                        )}

                        {/* Vehicle (Bike, Car, Cab only — no Auto) + Safety Filters */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {VEHICLE_FILTERS.map((vf) => {
                            const Icon = vf.icon;
                            const active = vehicleFilter === vf.id;
                            return (
                              <button
                                key={vf.id}
                                type="button"
                                onClick={() => setVehicleFilter(vf.id)}
                                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                                  active
                                    ? 'border-[#0F295C] bg-[#0F295C] text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#0F295C]'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                                {vf.label}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setWomenOnly((v) => !v)}
                            className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                              womenOnly
                                ? 'border-rose-500 bg-rose-50 text-rose-700'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Women Only
                          </button>
                        </div>

                        {/* Co-Rider Matches List */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                              Co-Riders Going Your Way ({rides.length})
                            </h2>
                            <span className="text-[11px] font-semibold text-[#2563EB]">
                              UPI Ready · Route Match
                            </span>
                          </div>

                          {rides.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                              <p className="text-sm font-bold text-slate-700">
                                No matching co-riders for this filter yet
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Switch vehicle filter to All or publish your ride so others heading to {drop?.name} can join you!
                              </p>
                              <button
                                type="button"
                                onClick={() => setShareMode('offer')}
                                className="mt-3 rounded-xl bg-[#0F295C] px-4 py-2 text-xs font-bold text-white"
                              >
                                Offer This Ride
                              </button>
                            </div>
                          ) : (
                            rides.map((ride) => {
                              const isSel = selectedRide?.id === ride.id;
                              return (
                                <div
                                  key={ride.id}
                                  onClick={() => setSelectedRide(ride)}
                                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                                    isSel
                                      ? 'border-[#2563EB] bg-blue-50/40 shadow-sm'
                                      : 'border-slate-200 bg-white hover:border-blue-300'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F295C] font-bold text-white">
                                        {ride.host.name.charAt(0)}
                                      </div>
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="text-sm font-bold text-slate-900">
                                            {ride.host.name}
                                          </span>
                                          <BadgeCheck className="w-4 h-4 text-[#2563EB]" />
                                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600">
                                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                            {ride.host.rating}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                          {ride.vehicleLabel} · {ride.vehicleModel}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="text-right">
                                      <div className="flex items-baseline justify-end gap-1.5">
                                        <span className="text-xs text-slate-400 line-through">
                                          ₹{ride.competitorFare}
                                        </span>
                                        <span className="text-base font-extrabold text-[#0F295C]">
                                          ₹{ride.pricePerSeat}
                                        </span>
                                      </div>
                                      <span className="inline-block rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                        Save ₹{ride.savingsAmount} ({ride.discountPercent}% off)
                                      </span>
                                    </div>
                                  </div>

                                  <div className="mt-2.5 rounded-xl bg-slate-100/80 px-3 py-2 text-xs">
                                    <div className="flex items-center justify-between text-slate-800 font-semibold">
                                      <span className="truncate">{ride.pickupName}</span>
                                      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#2563EB] mx-1" />
                                      <span className="truncate text-right">{ride.dropName}</span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                      <span className="rounded-full bg-blue-100 px-2 py-0.5 font-bold text-[#0F295C]">
                                        {ride.match.matchScore}% Route Match
                                      </span>
                                      <span>· {ride.departureLabel}</span>
                                      <span>· {ride.seatsAvailable} seat{ride.seatsAvailable > 1 ? 's' : ''} left</span>
                                    </div>
                                  </div>

                                  {ride.notes && (
                                    <p className="mt-2 text-[11px] text-slate-500 line-clamp-1">
                                      {ride.notes}
                                    </p>
                                  )}

                                  <div className="mt-3 flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-medium text-slate-500">
                                      {ride.host.idBadge}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openUpiCheckout(ride);
                                      }}
                                      className="rounded-xl bg-[#0F295C] px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-[#1E3A8A] transition"
                                    >
                                      Pay via UPI & Join
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}
              </>
            )}

            {/* TAB 2: MY TRIPS & SAVINGS */}
            {tab === 'trips' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-gradient-to-br from-[#0F295C] to-[#1E3A8A] p-4 text-white shadow-md">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-200">
                    Your On the Goo Wallet Savings
                  </div>
                  <div className="mt-1 flex items-baseline justify-between">
                    <span className="text-3xl font-extrabold text-white">
                      ₹{currentUser?.totalSavedInr || 0}
                    </span>
                    <span className="text-xs text-blue-100">
                      {currentUser?.tripsCompleted || 0} shared rides completed
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-blue-200">
                    Total saved compared to standard Ola, Uber & Rapido fares.
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Joined Co-Rides ({myTrips.joined.length})
                  </h3>
                  {myTrips.joined.length === 0 ? (
                    <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      You haven't joined a ride yet. Pick a co-rider on the Share tab!
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {myTrips.joined.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#0F295C]">
                              {b.pickupName} → {b.dropName}
                            </span>
                            <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0F295C]">
                              {b.status}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            Co-rider: {b.host.name} · Paid ₹{b.paidFare} via {b.paymentApp || 'UPI'} (Saved ₹{b.savingsAmount})
                          </div>
                          {(b.status === 'confirmed' || b.status === 'picked_up') && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveBooking(b);
                                setTab('explore');
                              }}
                              className="mt-2.5 flex items-center gap-1 rounded-xl bg-[#0F295C] px-3 py-1.5 text-xs font-bold text-white"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              Open Live Ride & Chat (PIN: {b.rideOtp})
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Rides You Offered ({myTrips.hosted.length})
                  </h3>
                  {myTrips.hosted.length === 0 ? (
                    <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                      Going somewhere? Use "Offer Your Ride" to split costs with verified riders.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {myTrips.hosted.map((h) => (
                        <div
                          key={h.id}
                          className="rounded-2xl border border-slate-200 bg-white p-3 text-xs"
                        >
                          <div className="font-bold text-[#0F295C]">
                            {h.pickupName} → {h.dropName}
                          </div>
                          <div className="mt-1 text-slate-500">
                            {h.vehicleModel} · ₹{h.pricePerSeat}/seat · {h.seatsAvailable}/{h.seatsTotal} seats left · {h.coRiderCount} joined
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: ON THE GOO WALLET */}
            {tab === 'wallet' && (
              <WalletPanel
                currentUser={currentUser}
                onUserUpdated={setCurrentUser}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}

            {/* TAB 4: 24x7 CUSTOMER SUPPORT CHAT */}
            {tab === 'support' && (
              <SupportChatPanel
                currentUser={currentUser}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}

            {/* TAB 4: SAFETY, GOOGLE MAPS KEY & PROFILE */}
            {tab === 'safety' && (
              <div className="space-y-4">
                {currentUser ? (
                  <form
                    onSubmit={handleSaveProfile}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0F295C] text-lg font-extrabold text-white">
                          {currentUser.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-bold text-[#0F295C] flex items-center gap-1.5">
                            {currentUser.name}
                            <BadgeCheck className="w-4 h-4 text-[#2563EB]" />
                          </div>
                          <div className="text-xs text-slate-500">{currentUser.idBadge}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setToken(null);
                          setCurrentUser(null);
                          setActiveBooking(null);
                          setMyTrips({ joined: [], hosted: [] });
                          setGuestBrowse(false);
                        }}
                        className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:text-rose-600"
                        title="Sign out"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Display Name</label>
                      <input
                        type="text"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Emergency SOS Contact</label>
                      <input
                        type="text"
                        value={profileForm.sosContact}
                        onChange={(e) =>
                          setProfileForm((p) => ({ ...p, sosContact: e.target.value }))
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600">Co-Rider Bio</label>
                      <input
                        type="text"
                        value={profileForm.bio}
                        onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="w-full rounded-xl bg-[#0F295C] py-2.5 text-xs font-bold text-white hover:bg-[#1E3A8A]"
                    >
                      {savingProfile ? 'Saving...' : 'Save Safety Preferences'}
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthOpen(true)}
                    className="w-full rounded-2xl bg-[#0F295C] py-3 text-sm font-bold text-white"
                  >
                    Sign In / Verify Profile
                  </button>
                )}

                {/* Optional Google Maps JS SDK Key Config */}
                <form
                  onSubmit={handleSaveGoogleKey}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                >
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F295C]">
                    <KeyRound className="w-4 h-4 text-[#2563EB]" />
                    Google Maps API Key (Optional)
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Google Maps Route View works right now with zero key. To unlock custom interactive pins directly on the Google Maps JS SDK, paste a Google Cloud Maps API key here (or set <code className="text-[#0F295C] font-semibold">VITE_GOOGLE_MAPS_API_KEY</code>).
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={gmapsDraft}
                      onChange={(e) => setGmapsDraft(e.target.value)}
                      placeholder="AIzaSy..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#0F295C] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
                    >
                      Apply
                    </button>
                  </div>
                </form>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F295C]">
                    <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                    Co-Rider Safety Shield
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    <li>• 4-Digit Start PIN required before any ride begins</li>
                    <li>• Government / Corporate ID & Rating badges on every profile</li>
                    <li>• One-tap Live Route Share & Emergency SOS contact alert</li>
                    <li>• Optional "Women Only" co-rider filter</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F295C]">
                    <Download className="w-4 h-4 text-[#2563EB]" />
                    Install Mobile App & Free Google Launch
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    On the Goo is built as a full Progressive Web App (PWA) + Node backend. Install it on Android/Desktop, and deploy free on Google Cloud Run / Firebase Hosting (see <code className="text-[#0F295C] font-semibold">DEPLOY_TO_GOOGLE.md</code>).
                  </p>
                  <button
                    type="button"
                    onClick={handleInstallPWA}
                    className="w-full rounded-xl bg-[#0F295C] py-2 text-xs font-bold text-white hover:bg-[#1E3A8A] transition"
                  >
                    Install On the Goo App
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Bottom Navigation */}
          <nav className="lg:hidden absolute bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 px-1 py-1.5 backdrop-blur-md">
            {[
              { id: 'explore', label: 'Share', icon: Compass },
              { id: 'trips', label: 'Trips', icon: History },
              { id: 'wallet', label: 'Wallet', icon: Wallet },
              { id: 'support', label: 'Support', icon: Headphones },
              { id: 'safety', label: 'Safety', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                    active ? 'text-[#0F295C]' : 'text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </section>
      </div>

      <UpiPaymentModal
        ride={checkoutRide}
        walletBalance={currentUser?.walletBalanceInr || 0}
        open={Boolean(checkoutRide)}
        busy={paying}
        onClose={() => setCheckoutRide(null)}
        onOpenWalletTopup={() => setTab('wallet')}
        onConfirmPayment={handleConfirmUpiAndJoin}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          fetchMyTrips();
        }}
      />
    </div>
  );
}
