import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, ExternalLink, Map as MapIcon, Navigation } from 'lucide-react';

function loadGoogleMapsSdk(apiKey) {
  if (!apiKey) return Promise.reject(new Error('No Google Maps API key'));
  if (window.google?.maps) return Promise.resolve(window.google.maps);

  return new Promise((resolve, reject) => {
    const existing = document.getElementById('google-maps-sdk');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-sdk';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error('Google Maps failed to initialize'));
    };
    script.onerror = () => reject(new Error('Failed to load Google Maps SDK'));
    document.head.appendChild(script);
  });
}

function makePinIcon(color, label, pulse = false) {
  return L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `
      <div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;" class="${
        pulse ? 'pulse-pin' : ''
      }">
        <div style="width:24px;height:24px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(15,41,92,0.35);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;color:#FFFFFF;">
          ${label}
        </div>
      </div>
    `,
  });
}

function makeVehicleIcon(ride, isSelected) {
  const emoji =
    ride.vehicleType === 'bike'
      ? '🏍️'
      : ride.vehicleType === 'cab'
      ? '🚕'
      : '🚗';

  return L.divIcon({
    className: '',
    iconSize: [82, 34],
    iconAnchor: [41, 17],
    html: `
      <div style="
        display:inline-flex;align-items:center;gap:4px;
        padding:4px 9px;border-radius:9999px;
        background:${isSelected ? '#0F295C' : '#FFFFFF'};
        color:${isSelected ? '#FFFFFF' : '#0F295C'};
        border:2px solid ${isSelected ? '#2563EB' : '#0F295C'};
        box-shadow:0 6px 16px rgba(15,23,42,0.2);
        font-size:11px;font-weight:800;white-space:nowrap;
        transform:${isSelected ? 'scale(1.08)' : 'scale(1)'};
        transition:transform 0.15s ease;
      ">
        <span>${emoji}</span>
        <span>₹${ride.pricePerSeat}</span>
      </div>
    `,
  });
}

export default function RideMap({
  center,
  pickup,
  drop,
  rides,
  selectedRide,
  onSelectRide,
  mapPickMode,
  onMapPick,
  activeBooking,
  googleMapsKey,
}) {
  const effectiveKey =
    googleMapsKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  // 'google' renders exact Google Maps (JS SDK if key exists, or official Google Maps Embed)
  // 'interactive' renders bright Leaflet Voyager map for clicking markers & tap-to-pin without a key
  const [mapMode, setMapMode] = useState('google');
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState('');

  // Auto-switch to interactive tap-to-pin if user clicked "Pin" without a Google JS API key
  useEffect(() => {
    if (mapPickMode && !sdkReady) {
      setMapMode('interactive');
    }
  }, [mapPickMode, sdkReady]);

  // Load Google Maps JS SDK when an API key is provided
  useEffect(() => {
    if (!effectiveKey) {
      setSdkReady(false);
      return;
    }
    loadGoogleMapsSdk(effectiveKey)
      .then(() => {
        setSdkReady(true);
        setSdkError('');
      })
      .catch((err) => {
        setSdkReady(false);
        setSdkError(err.message);
      });
  }, [effectiveKey]);

  // Google Maps Embed URL (exact Google Maps with zero key required)
  const googleEmbedUrl = useMemo(() => {
    if (activeBooking?.pickupLat && activeBooking?.dropLat) {
      return `https://maps.google.com/maps?f=d&saddr=${activeBooking.pickupLat},${activeBooking.pickupLng}&daddr=${activeBooking.dropLat},${activeBooking.dropLng}&ie=UTF8&output=embed`;
    }
    if (pickup?.lat && drop?.lat) {
      return `https://maps.google.com/maps?f=d&saddr=${pickup.lat},${pickup.lng}&daddr=${drop.lat},${drop.lng}&ie=UTF8&output=embed`;
    }
    const lat = center?.[0] || 12.9716;
    const lng = center?.[1] || 77.5946;
    return `https://maps.google.com/maps?q=${lat},${lng}&z=12&ie=UTF8&output=embed`;
  }, [center, pickup, drop, activeBooking]);

  const openExternalGoogleMapsUrl = useMemo(() => {
    if (pickup?.lat && drop?.lat) {
      return `https://www.google.com/maps/dir/?api=1&origin=${pickup.lat},${pickup.lng}&destination=${drop.lat},${drop.lng}&travelmode=driving`;
    }
    const lat = center?.[0] || 12.9716;
    const lng = center?.[1] || 77.5946;
    return `https://www.google.com/maps/@${lat},${lng},12z`;
  }, [center, pickup, drop]);

  // Refs for Google Maps JS SDK
  const gmapContainerRef = useRef(null);
  const gmapRef = useRef(null);
  const gOverlaysRef = useRef([]);

  useEffect(() => {
    if (!sdkReady || mapMode !== 'google' || !gmapContainerRef.current) return;
    if (!gmapRef.current) {
      gmapRef.current = new window.google.maps.Map(gmapContainerRef.current, {
        center: { lat: center?.[0] || 12.9716, lng: center?.[1] || 77.5946 },
        zoom: 12,
        mapTypeControl: true,
        streetViewControl: false,
        fullscreenControl: false,
      });
    }
  }, [sdkReady, mapMode]);

  useEffect(() => {
    const gmap = gmapRef.current;
    if (!sdkReady || !gmap || mapMode !== 'google') return;

    const clickListener = gmap.addListener('click', (e) => {
      if (mapPickMode && onMapPick) {
        onMapPick({
          lat: Number(e.latLng.lat().toFixed(5)),
          lng: Number(e.latLng.lng().toFixed(5)),
        });
      }
    });
    return () => window.google.maps.event.removeListener(clickListener);
  }, [sdkReady, mapMode, mapPickMode, onMapPick]);

  useEffect(() => {
    const gmap = gmapRef.current;
    if (!sdkReady || !gmap || mapMode !== 'google') return;

    for (const ov of gOverlaysRef.current) {
      ov.setMap(null);
    }
    gOverlaysRef.current = [];

    const bounds = new window.google.maps.LatLngBounds();
    let count = 0;

    if (pickup?.lat && pickup?.lng) {
      const m = new window.google.maps.Marker({
        position: { lat: pickup.lat, lng: pickup.lng },
        map: gmap,
        label: { text: 'A', color: '#FFFFFF', fontWeight: 'bold' },
        title: `Pickup: ${pickup.name}`,
      });
      gOverlaysRef.current.push(m);
      bounds.extend({ lat: pickup.lat, lng: pickup.lng });
      count++;
    }

    if (drop?.lat && drop?.lng) {
      const m = new window.google.maps.Marker({
        position: { lat: drop.lat, lng: drop.lng },
        map: gmap,
        label: { text: 'B', color: '#FFFFFF', fontWeight: 'bold' },
        title: `Destination: ${drop.name}`,
      });
      gOverlaysRef.current.push(m);
      bounds.extend({ lat: drop.lat, lng: drop.lng });
      count++;
    }

    if (pickup?.lat && drop?.lat) {
      const line = new window.google.maps.Polyline({
        path: [
          { lat: pickup.lat, lng: pickup.lng },
          { lat: drop.lat, lng: drop.lng },
        ],
        geodesic: true,
        strokeColor: '#1E3A8A',
        strokeOpacity: 0.9,
        strokeWeight: 4,
        map: gmap,
      });
      gOverlaysRef.current.push(line);
    }

    (rides || []).forEach((ride) => {
      const m = new window.google.maps.Marker({
        position: { lat: ride.pickupLat, lng: ride.pickupLng },
        map: gmap,
        label: {
          text: `₹${ride.pricePerSeat}`,
          color: '#FFFFFF',
          fontSize: '11px',
          fontWeight: 'bold',
        },
        title: `${ride.host.name} · ${ride.vehicleModel} (₹${ride.pricePerSeat})`,
      });
      m.addListener('click', () => onSelectRide?.(ride));
      gOverlaysRef.current.push(m);
    });

    if (count >= 2) {
      gmap.fitBounds(bounds, 60);
    } else if (center) {
      gmap.setCenter({ lat: center[0], lng: center[1] });
    }
  }, [sdkReady, mapMode, pickup, drop, rides, center, onSelectRide]);

  // Bright Interactive Leaflet Voyager Map (used in 'interactive' mode)
  const leafletContainerRef = useRef(null);
  const leafletMapRef = useRef(null);
  const leafletLayersRef = useRef(null);
  const liveMarkerRef = useRef(null);

  useEffect(() => {
    if (mapMode !== 'interactive' || !leafletContainerRef.current) return;
    if (leafletMapRef.current) return;

    const map = L.map(leafletContainerRef.current, {
      center: center || [12.9716, 77.5946],
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    leafletMapRef.current = map;
    leafletLayersRef.current = group;

    return () => {
      map.remove();
      leafletMapRef.current = null;
      leafletLayersRef.current = null;
    };
  }, [mapMode]);

  useEffect(() => {
    if (mapMode !== 'interactive' || !leafletMapRef.current || !center) return;
    leafletMapRef.current.flyTo(center, 12, { duration: 0.6 });
  }, [mapMode, center?.[0], center?.[1]]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (mapMode !== 'interactive' || !map) return;

    const handleClick = (e) => {
      if (mapPickMode && onMapPick) {
        onMapPick({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      }
    };
    map.on('click', handleClick);
    return () => map.off('click', handleClick);
  }, [mapMode, mapPickMode, onMapPick]);

  useEffect(() => {
    const map = leafletMapRef.current;
    const group = leafletLayersRef.current;
    if (mapMode !== 'interactive' || !map || !group) return;

    group.clearLayers();
    const boundsPoints = [];

    if (pickup?.lat && pickup?.lng) {
      L.marker([pickup.lat, pickup.lng], {
        icon: makePinIcon('#0F295C', 'A', true),
      })
        .bindTooltip(`Pickup: ${pickup.name}`, { direction: 'top' })
        .addTo(group);
      boundsPoints.push([pickup.lat, pickup.lng]);
    }

    if (drop?.lat && drop?.lng) {
      L.marker([drop.lat, drop.lng], {
        icon: makePinIcon('#EA580C', 'B', false),
      })
        .bindTooltip(`Drop: ${drop.name}`, { direction: 'top' })
        .addTo(group);
      boundsPoints.push([drop.lat, drop.lng]);
    }

    if (pickup?.lat && drop?.lat) {
      L.polyline(
        [
          [pickup.lat, pickup.lng],
          [drop.lat, drop.lng],
        ],
        {
          color: '#1E3A8A',
          weight: 4,
          opacity: 0.85,
          dashArray: '8 8',
        }
      ).addTo(group);
    }

    if (selectedRide) {
      L.polyline(
        [
          [selectedRide.pickupLat, selectedRide.pickupLng],
          [selectedRide.dropLat, selectedRide.dropLng],
        ],
        {
          color: '#2563EB',
          weight: 4,
          opacity: 0.75,
        }
      ).addTo(group);
    }

    (rides || []).forEach((ride) => {
      const isSel = selectedRide?.id === ride.id;
      const marker = L.marker([ride.pickupLat, ride.pickupLng], {
        icon: makeVehicleIcon(ride, isSel),
      }).addTo(group);
      marker.on('click', () => onSelectRide?.(ride));
    });

    if (boundsPoints.length === 2 && !activeBooking) {
      map.fitBounds(boundsPoints, { padding: [60, 60], maxZoom: 13 });
    }
  }, [mapMode, pickup, drop, rides, selectedRide, activeBooking, onSelectRide]);

  useEffect(() => {
    const map = leafletMapRef.current;
    if (mapMode !== 'interactive' || !map) return;

    if (liveMarkerRef.current) {
      liveMarkerRef.current.remove();
      liveMarkerRef.current = null;
    }

    if (!activeBooking || activeBooking.status === 'completed' || activeBooking.status === 'cancelled') {
      return;
    }

    const start = [activeBooking.pickupLat, activeBooking.pickupLng];
    const end = [activeBooking.dropLat, activeBooking.dropLng];
    if (!start[0] || !end[0]) return;

    map.fitBounds([start, end], { padding: [70, 70], maxZoom: 13 });

    let progress = activeBooking.status === 'picked_up' ? 0.35 : 0.05;
    const marker = L.marker(start, {
      icon: L.divIcon({
        className: '',
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: `<div style="width:38px;height:38px;border-radius:9999px;background:#0F295C;color:#FFFFFF;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 6px 18px rgba(15,41,92,0.45);">🚘</div>`,
      }),
    }).addTo(map);
    liveMarkerRef.current = marker;

    const timer = setInterval(() => {
      progress += activeBooking.status === 'picked_up' ? 0.03 : 0.01;
      if (progress > 0.95) progress = 0.25;
      const lat = start[0] + (end[0] - start[0]) * progress;
      const lng = start[1] + (end[1] - start[1]) * progress;
      marker.setLatLng([lat, lng]);
    }, 900);

    return () => {
      clearInterval(timer);
      marker.remove();
    };
  }, [mapMode, activeBooking]);

  const handleRecenter = () => {
    if (mapMode === 'interactive' && leafletMapRef.current) {
      if (pickup?.lat && drop?.lat) {
        leafletMapRef.current.fitBounds(
          [
            [pickup.lat, pickup.lng],
            [drop.lat, drop.lng],
          ],
          { padding: [60, 60], maxZoom: 13 }
        );
      } else if (center) {
        leafletMapRef.current.flyTo(center, 12);
      }
    }
  };

  return (
    <div className="relative w-full h-full bg-[#E8EEF5]">
      {/* Exact Google Maps View (SDK when key set, or official Google Maps Embed) */}
      {mapMode === 'google' &&
        (sdkReady ? (
          <div
            ref={gmapContainerRef}
            className={`w-full h-full ${mapPickMode ? 'cursor-crosshair' : ''}`}
          />
        ) : (
          <iframe
            title="Google Maps Route View"
            src={googleEmbedUrl}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        ))}

      {/* Bright Interactive Co-Rider Map */}
      {mapMode === 'interactive' && (
        <div
          ref={leafletContainerRef}
          className={`w-full h-full ${mapPickMode ? 'cursor-crosshair' : ''}`}
        />
      )}

      {/* Map Mode Switcher Pill */}
      <div className="absolute top-3 left-3 z-[500] flex items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-md backdrop-blur-md">
        <button
          type="button"
          onClick={() => setMapMode('google')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
            mapMode === 'google'
              ? 'bg-[#0F295C] text-white shadow-sm'
              : 'text-slate-600 hover:text-[#0F295C]'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          Google Maps
        </button>
        <button
          type="button"
          onClick={() => setMapMode('interactive')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
            mapMode === 'interactive'
              ? 'bg-[#2563EB] text-white shadow-sm'
              : 'text-slate-600 hover:text-[#0F295C]'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          Co-Rider Pins ({rides?.length || 0})
        </button>
      </div>

      {mapPickMode && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-[500] rounded-full bg-[#0F295C] px-4 py-1.5 text-xs font-bold text-white shadow-lg">
          Tap anywhere on map to set {mapPickMode === 'pickup' ? 'Pickup (A)' : 'Destination (B)'}
        </div>
      )}

      {sdkError && (
        <div className="absolute bottom-14 left-3 z-[500] rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800 shadow">
          Google Maps SDK key error ({sdkError}) — showing Google Maps Embed.
        </div>
      )}

      {/* Bottom-Right Map Controls */}
      <div className="absolute bottom-5 right-3 z-[450] flex flex-col gap-2">
        <a
          href={openExternalGoogleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs font-bold text-[#0F295C] shadow-md backdrop-blur-md hover:border-[#2563EB] transition"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#2563EB]" />
          <span>Open in Google Maps</span>
        </a>
        {mapMode === 'interactive' && (
          <button
            type="button"
            onClick={handleRecenter}
            title="Fit route on map"
            className="flex items-center justify-center self-end rounded-xl border border-slate-200 bg-white/95 p-2.5 text-[#0F295C] shadow-md backdrop-blur-md hover:border-[#2563EB] transition"
          >
            <Crosshair className="w-4 h-4 text-[#2563EB]" />
          </button>
        )}
      </div>
    </div>
  );
}
