import { useEffect, useState } from 'react';
import { Bike, Car, Clock, MapPin, PlusCircle, Sparkles } from 'lucide-react';
import { apiRequest } from '../api';
import LocationSelect from './LocationSelect';

const VEHICLES = [
  { id: 'bike', label: 'Bike Pool', icon: Bike, defaultModel: 'Honda Activa / Apache', seats: 1 },
  { id: 'car', label: 'Car Pool', icon: Car, defaultModel: 'Hyundai i20 / Swift', seats: 3 },
  { id: 'cab', label: 'Cab Split', icon: Car, defaultModel: 'Sedan / Dzire Split', seats: 3 },
];

export default function OfferRideForm({
  city,
  center,
  tripScope,
  locations,
  pickup,
  drop,
  onSetPickup,
  onSetDrop,
  onPickOnMap,
  currentUser,
  onRequireAuth,
  onRidePublished,
}) {
  const [vehicleType, setVehicleType] = useState('car');
  const [vehicleModel, setVehicleModel] = useState('Hyundai i20 (White)');
  const [vehiclePlate, setVehiclePlate] = useState('TS 09 OTG 2026');
  const [departureLabel, setDepartureLabel] = useState(
    tripScope === 'intercity' ? 'Today, 6:00 PM' : 'In 10 mins'
  );
  const [seatsTotal, setSeatsTotal] = useState(2);
  const [genderPreference, setGenderPreference] = useState('any');
  const [notes, setNotes] = useState('Direct route · Happy to split & save 15%+');
  const [estimate, setEstimate] = useState(null);
  const [customPrice, setCustomPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDepartureLabel(tripScope === 'intercity' ? 'Today, 6:00 PM' : 'In 10 mins');
  }, [tripScope]);

  useEffect(() => {
    if (!pickup?.lat || !drop?.lat) return;
    apiRequest(
      `/api/estimate?pickupLat=${pickup.lat}&pickupLng=${pickup.lng}&dropLat=${drop.lat}&dropLng=${drop.lng}`
    )
      .then((res) => {
        const match = res.estimates?.find((e) => e.vehicleType === vehicleType);
        setEstimate(match || null);
      })
      .catch(() => {});
  }, [pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, vehicleType]);

  const handleVehicleSelect = (v) => {
    setVehicleType(v.id);
    setSeatsTotal(v.seats);
    setVehicleModel(v.defaultModel);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!pickup?.name || !drop?.name) {
      setError('Please select both pickup and destination.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest('/api/rides', {
        method: 'POST',
        body: JSON.stringify({
          city,
          tripScope,
          vehicleType,
          vehicleModel,
          vehiclePlate,
          pickupName: pickup.name,
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropName: drop.name,
          dropLat: drop.lat,
          dropLng: drop.lng,
          departureLabel,
          seatsTotal,
          customPrice: customPrice ? Number(customPrice) : null,
          genderPreference,
          notes,
        }),
      });
      onRidePublished(res.ride);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0F295C]">
          <Sparkles className="w-4 h-4 text-[#2563EB]" />
          {tripScope === 'intercity'
            ? 'Driving to another City or District? Share seats!'
            : 'Going somewhere? Share your ride & cut travel cost!'}
        </div>
        <p className="mt-1 text-[11px] text-slate-600">
          On the Goo automatically caps co-rider fare at <strong className="text-[#0F295C]">15% less</strong> than Ola, Uber & Rapido so strangers heading to your destination join fast.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Route quick selectors */}
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0F295C]" />
          <LocationSelect
            ariaLabel="Offer ride pickup"
            value={pickup}
            locations={locations}
            tripScope={tripScope}
            fallbackCenter={center}
            placeholder={
              tripScope === 'intercity'
                ? 'From: Type origin district or city'
                : 'From: Type your pickup area'
            }
            onSelect={onSetPickup}
          />
          <button
            type="button"
            onClick={() => onPickOnMap('pickup')}
            className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-[#0F295C] hover:border-[#2563EB]"
          >
            <MapPin className="w-3 h-3 inline mr-0.5 text-[#2563EB]" />
            Pin
          </button>
        </div>

        <div className="border-t border-slate-200" />

        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#EA580C]" />
          <LocationSelect
            ariaLabel="Offer ride destination"
            value={drop}
            locations={locations}
            tripScope={tripScope}
            fallbackCenter={center}
            placeholder={
              tripScope === 'intercity'
                ? 'To: Type destination district or city'
                : 'To: Type your destination'
            }
            onSelect={onSetDrop}
          />
          <button
            type="button"
            onClick={() => onPickOnMap('drop')}
            className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-bold text-[#EA580C] hover:border-[#EA580C]"
          >
            <MapPin className="w-3 h-3 inline mr-0.5" />
            Pin
          </button>
        </div>
      </div>

      {/* Vehicle picker */}
      <div>
        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Your Ride Mode
        </label>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {VEHICLES.map((v) => {
            const Icon = v.icon;
            const active = vehicleType === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => handleVehicleSelect(v)}
                className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-center transition ${
                  active
                    ? 'border-[#0F295C] bg-[#0F295C] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#0F295C]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-bold">{v.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Vehicle & Timing details */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-[11px] font-semibold text-slate-600">Vehicle Model</label>
          <input
            type="text"
            value={vehicleModel}
            onChange={(e) => setVehicleModel(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold text-slate-600">Number Plate</label>
          <input
            type="text"
            value={vehiclePlate}
            onChange={(e) => setVehiclePlate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Departure
          </label>
          <select
            value={departureLabel}
            onChange={(e) => setDepartureLabel(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          >
            <option>Leaving now</option>
            <option>In 5 mins</option>
            <option>In 10 mins</option>
            <option>In 30 mins</option>
            <option>Today, 6:00 PM</option>
            <option>Today, 8:30 PM</option>
            <option>Tomorrow, 6:30 AM</option>
            <option>Tomorrow, 8:30 AM</option>
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-slate-600">Seats Open</label>
          <select
            value={seatsTotal}
            onChange={(e) => setSeatsTotal(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          >
            {[1, 2, 3, 4].map((s) => (
              <option key={s} value={s}>
                {s} {s === 1 ? 'Seat' : 'Seats'}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-[11px] font-semibold text-slate-600">Co-Rider Pref</label>
          <select
            value={genderPreference}
            onChange={(e) => setGenderPreference(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
          >
            <option value="any">Anyone</option>
            <option value="female_preferred">Women Only</option>
          </select>
        </div>
      </div>

      {/* Live 15% cap pricing preview */}
      {estimate && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">
              {estimate.competitorName} est. ({estimate.distanceKm} km):
            </span>
            <span className="text-slate-400 line-through">₹{estimate.competitorFare}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F295C]">
              Max Co-Rider Fare (-{estimate.discountPercent}%):
            </span>
            <span className="text-base font-extrabold text-[#0F295C]">₹{estimate.onTheGoFare} / seat</span>
          </div>
          <div className="mt-2">
            <input
              type="number"
              min="15"
              max={estimate.onTheGoFare}
              value={customPrice}
              onChange={(e) => setCustomPrice(e.target.value)}
              placeholder={`Optional lower split fare (max ₹${estimate.onTheGoFare})`}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#2563EB]"
            />
          </div>
        </div>
      )}

      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Trip note (e.g. Extra helmet available / AC on)"
        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#2563EB] focus:bg-white"
      />

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0F295C] py-3 text-sm font-extrabold text-white shadow-lg shadow-blue-900/20 hover:bg-[#1E3A8A] transition disabled:opacity-60"
      >
        <PlusCircle className="w-4 h-4" />
        <span>{submitting ? 'Publishing Ride...' : 'Publish Shared Ride'}</span>
      </button>
    </form>
  );
}
