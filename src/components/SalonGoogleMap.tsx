import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
  type MapCameraChangedEvent,
  type MapCameraProps,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Car,
  Crosshair,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';
import type {AppLanguage} from '../i18n/translations';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

type TravelModeOption = 'DRIVING' | 'TWO_WHEELER' | 'WALKING';

interface ResolvedSalonPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  googleMapsURI: string | null;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  travelMode: TravelModeOption;
}

interface SalonGoogleMapProps {
  brandName: string;
  displayBrand: string;
  address: string;
  displayAddress: string;
  lang: AppLanguage;
  resolvedDark: boolean;
}

const COPY = {
  en: {
    sectionKicker: 'Location & Directions',
    sectionTitle: 'Find Us on the Map',
    locating: 'Finding salon location on Google Maps…',
    missingKey: 'Interactive map is unavailable right now. Open Google Maps for directions.',
    placeNotFound: 'We could not pinpoint this address on the interactive map yet.',
    placeError: 'Unable to load the interactive map right now.',
    openInMaps: 'Open in Google Maps',
    getDirections: 'Directions from My Location',
    findingRoute: 'Finding route…',
    updatingRoute: 'Updating route…',
    clearRoute: 'Clear route',
    recenter: 'Recenter',
    youAreHere: 'Your location',
    drive: 'Drive',
    twoWheeler: '2-Wheeler',
    walk: 'Walk',
    routeFailed: 'Could not compute a route right now. Try opening directions in Google Maps.',
    geoUnsupported: 'Location access is not supported in this browser.',
    geoDenied: 'Location permission was declined. You can still open directions in Google Maps.',
    geoTimeout: 'Unable to get your current location. Please try again.',
    distanceLabel: 'Distance',
    etaLabel: 'Est. time',
    privacyNote: 'Your location is used only while directions are open and is never stored.',
  },
  mr: {
    sectionKicker: 'ठिकाण आणि मार्ग',
    sectionTitle: 'नकाशावर आम्हाला शोधा',
    locating: 'Google Maps वर सलूनचे ठिकाण शोधत आहे…',
    missingKey: 'सध्या परस्परसंवादी नकाशा उपलब्ध नाही. मार्गासाठी Google Maps उघडा.',
    placeNotFound: 'या पत्त्याचे अचूक स्थान नकाशावर सध्या आढळले नाही.',
    placeError: 'सध्या परस्परसंवादी नकाशा लोड होऊ शकला नाही.',
    openInMaps: 'Google Maps मध्ये उघडा',
    getDirections: 'माझ्या ठिकाणाहून मार्ग',
    findingRoute: 'मार्ग शोधत आहे…',
    updatingRoute: 'मार्ग अद्ययावत करत आहे…',
    clearRoute: 'मार्ग काढा',
    recenter: 'पुन्हा मध्यभागी आणा',
    youAreHere: 'तुमचे ठिकाण',
    drive: 'कार',
    twoWheeler: 'दुचाकी',
    walk: 'चालत',
    routeFailed: 'सध्या मार्ग काढता आला नाही. कृपया Google Maps मध्ये मार्ग उघडा.',
    geoUnsupported: 'या ब्राउझरमध्ये लोकेशन सेवा उपलब्ध नाही.',
    geoDenied: 'लोकेशनची परवानगी नाकारली गेली. तुम्ही Google Maps मध्ये मार्ग उघडू शकता.',
    geoTimeout: 'तुमचे सध्याचे ठिकाण मिळवता आले नाही. कृपया पुन्हा प्रयत्न करा.',
    distanceLabel: 'अंतर',
    etaLabel: 'अंदाजे वेळ',
    privacyNote: 'तुमचे ठिकाण फक्त मार्ग पाहतानाच वापरले जाते आणि कुठेही साठवले जात नाही.',
  },
} as const;

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const parts: string[] = [];
  if (err instanceof Error) {
    parts.push(err.name, err.message);
  } else if (typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    for (const key of ['name', 'message', 'code', 'status']) {
      if (rec[key] !== undefined) parts.push(String(rec[key]));
    }
  } else {
    parts.push(String(err));
  }
  const combined = parts.join(' ').toUpperCase();
  return (
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('OVER_QUERY_LIMIT') ||
    combined.includes('OVERQUOTAMAPERROR') ||
    combined.includes('QUOTAEXCEEDED') ||
    combined.includes('QUOTA EXCEEDED') ||
    /\b429\b/.test(combined)
  );
}

function formatDistance(meters: number, lang: AppLanguage): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) {
    return lang === 'mr' ? `${Math.round(meters)} मी` : `${Math.round(meters)} m`;
  }
  const km = meters / 1000;
  const text = km >= 10 ? km.toFixed(0) : km.toFixed(1);
  return lang === 'mr' ? `${text} किमी` : `${text} km`;
}

function formatDuration(millis: number, lang: AppLanguage): string {
  if (!Number.isFinite(millis) || millis < 0) return '—';
  const totalMins = Math.max(1, Math.round(millis / 60000));
  if (totalMins < 60) {
    return lang === 'mr' ? `${totalMins} मि` : `${totalMins} min`;
  }
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (lang === 'mr') {
    return mins > 0 ? `${hrs} तास ${mins} मि` : `${hrs} तास`;
  }
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

interface InnerMapViewProps {
  brandName: string;
  displayBrand: string;
  address: string;
  displayAddress: string;
  lang: AppLanguage;
  resolvedDark: boolean;
  externalSearchUrl: string;
}

const InnerMapView: React.FC<InnerMapViewProps> = ({
  brandName,
  displayBrand,
  address,
  displayAddress,
  lang,
  resolvedDark,
  externalSearchUrl,
}) => {
  const t = COPY[lang];
  const map = useMap();
  const placesLibrary = useMapsLibrary('places');
  const routesLibrary = useMapsLibrary('routes');
  const [salonMarkerRef, salonMarker] = useAdvancedMarkerRef();

  const [place, setPlace] = useState<ResolvedSalonPlace | null>(null);
  const [loadingPlace, setLoadingPlace] = useState(true);
  const [placeStatus, setPlaceStatus] = useState<'ok' | 'empty' | 'error'>('ok');
  const [infoOpen, setInfoOpen] = useState(true);

  const [cameraProps, setCameraProps] = useState<MapCameraProps | null>(null);

  const [userLocation, setUserLocation] = useState<google.maps.LatLngLiteral | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVING');
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const routeBoundsRef = useRef<google.maps.LatLngBounds | null>(null);
  const inFlightPlaceKeyRef = useRef<string | null>(null);
  const lastFetchedPlaceKeyRef = useRef<string | null>(null);

  const requestLanguage = lang === 'mr' ? 'mr' : 'en';
  const textQuery = `${brandName}, ${address}`.trim();
  const placeRequestKey = `${requestLanguage}|${textQuery}`;

  const clearPolylines = useCallback(() => {
    for (const pl of polylinesRef.current) {
      pl.setMap(null);
    }
    polylinesRef.current = [];
    routeBoundsRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearPolylines();
    };
  }, [clearPolylines]);

  // Dynamically resolve salon coordinates via Places API (New) Text Search
  useEffect(() => {
    if (!placesLibrary || !textQuery) return;
    if (
      lastFetchedPlaceKeyRef.current === placeRequestKey ||
      inFlightPlaceKeyRef.current === placeRequestKey
    ) {
      return;
    }

    let cancelled = false;
    inFlightPlaceKeyRef.current = placeRequestKey;
    setLoadingPlace(true);
    setPlaceStatus('ok');

    placesLibrary.Place.searchByText({
      textQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
      maxResultCount: 1,
      language: requestLanguage,
      region: 'IN',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    })
      .then((res) => {
        if (cancelled) return;
        lastFetchedPlaceKeyRef.current = placeRequestKey;
        const first = res.places?.[0];
        const loc = first?.location;
        if (!first || !loc) {
          setPlace(null);
          setPlaceStatus('empty');
          return;
        }
        const position: google.maps.LatLngLiteral = {lat: loc.lat(), lng: loc.lng()};
        setPlace({
          id: first.id || textQuery,
          displayName: first.displayName || displayBrand,
          formattedAddress: first.formattedAddress || displayAddress,
          location: position,
          googleMapsURI: first.googleMapsURI || null,
        });
        setCameraProps((prev) => prev ?? {center: position, zoom: 15});
        setPlaceStatus('ok');
      })
      .catch((err) => {
        if (cancelled) return;
        lastFetchedPlaceKeyRef.current = placeRequestKey;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setPlace(null);
        setPlaceStatus('error');
      })
      .finally(() => {
        if (inFlightPlaceKeyRef.current === placeRequestKey) {
          inFlightPlaceKeyRef.current = null;
        }
        if (!cancelled) {
          setLoadingPlace(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [placesLibrary, placeRequestKey, requestLanguage, textQuery, displayBrand, displayAddress]);

  const computeRoute = useCallback(
    async (origin: google.maps.LatLngLiteral, mode: TravelModeOption) => {
      if (!routesLibrary || !place || !map) return;
      setRouteLoading(true);
      setRouteError('');

      try {
        const res = await routesLibrary.Route.computeRoutes({
          origin,
          destination: place.location,
          travelMode: mode,
          fields: ['distanceMeters', 'durationMillis', 'path', 'viewport'],
          language: requestLanguage,
          region: 'IN',
          internalUsageAttributionIds: [ATTRIBUTION_ID],
        });

        const route = res.routes?.[0];
        if (!route) {
          clearPolylines();
          setRouteSummary(null);
          setRouteError(t.routeFailed);
          return;
        }

        clearPolylines();
        const drawn = route.createPolylines({
          polylineOptions: {
            strokeColor: resolvedDark ? '#D49A3A' : '#B87D24',
            strokeOpacity: 0.92,
            strokeWeight: 5,
          },
          colorScheme: resolvedDark ? 'DARK' : 'LIGHT',
        });
        for (const pl of drawn) {
          pl.setMap(map);
        }
        polylinesRef.current = drawn;

        if (route.viewport) {
          routeBoundsRef.current = route.viewport;
          map.fitBounds(route.viewport, {top: 48, right: 40, bottom: 48, left: 40});
        }

        setRouteSummary({
          distanceMeters: route.distanceMeters ?? 0,
          durationMillis: route.durationMillis ?? 0,
          travelMode: mode,
        });
      } catch (err) {
        clearPolylines();
        setRouteSummary(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setRouteError(t.routeFailed);
      } finally {
        setRouteLoading(false);
      }
    },
    [routesLibrary, place, map, requestLanguage, clearPolylines, resolvedDark, t.routeFailed]
  );

  // Re-style polyline smoothly when light/dark theme changes while a route is active
  useEffect(() => {
    const strokeColor = resolvedDark ? '#D49A3A' : '#B87D24';
    for (const pl of polylinesRef.current) {
      pl.setOptions({strokeColor});
    }
  }, [resolvedDark]);

  const handleRequestDirections = () => {
    if (!place) return;
    if (userLocation) {
      void computeRoute(userLocation, travelMode);
      return;
    }
    if (!('geolocation' in navigator)) {
      setRouteError(t.geoUnsupported);
      return;
    }

    setRouteLoading(true);
    setRouteError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const origin: google.maps.LatLngLiteral = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(origin);
        void computeRoute(origin, travelMode);
      },
      (geoErr) => {
        setRouteLoading(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setRouteError(t.geoDenied);
        } else {
          setRouteError(t.geoTimeout);
        }
      },
      {enableHighAccuracy: false, timeout: 10000, maximumAge: 60000}
    );
  };

  const handleTravelModeChange = (mode: TravelModeOption) => {
    setTravelMode(mode);
    if (userLocation && place) {
      void computeRoute(userLocation, mode);
    }
  };

  const handleClearRoute = () => {
    clearPolylines();
    setRouteSummary(null);
    setUserLocation(null);
    setRouteError('');
    if (place && map) {
      map.panTo(place.location);
      map.setZoom(15);
    }
  };

  const handleRecenter = () => {
    if (!place || !map) return;
    if (routeBoundsRef.current) {
      map.fitBounds(routeBoundsRef.current, {top: 48, right: 40, bottom: 48, left: 40});
    } else {
      map.panTo(place.location);
      map.setZoom(15);
      setInfoOpen(true);
    }
  };

  const handleCameraChanged = (ev: MapCameraChangedEvent) => {
    setCameraProps({center: ev.detail.center, zoom: ev.detail.zoom});
  };

  const mapsOpenUrl = place?.googleMapsURI || externalSearchUrl;
  const externalDirectionsUrl = userLocation && place
    ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${place.location.lat},${place.location.lng}&travelmode=${travelMode === 'WALKING' ? 'walking' : 'driving'}`
    : place
      ? `https://www.google.com/maps/dir/?api=1&destination=${place.location.lat},${place.location.lng}`
      : externalSearchUrl;

  if (loadingPlace) {
    return (
      <div className="h-[360px] md:h-[420px] w-full flex flex-col items-center justify-center gap-3 bg-elevated/60 text-ink-muted p-6 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
        <p className="text-sm font-medium">{t.locating}</p>
      </div>
    );
  }

  if (!place || placeStatus !== 'ok' || !cameraProps) {
    return (
      <div className="h-[260px] md:h-[300px] w-full flex flex-col items-center justify-center gap-4 bg-elevated/50 p-6 text-center">
        <div className="w-11 h-11 rounded-xl bg-accent-soft flex items-center justify-center text-accent">
          <MapPin className="w-5 h-5" />
        </div>
        <div className="max-w-md space-y-1.5">
          <p className="text-sm font-semibold text-ink">
            {placeStatus === 'empty' ? t.placeNotFound : t.placeError}
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">{displayAddress}</p>
        </div>
        <a
          href={externalSearchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[42px]"
        >
          <ExternalLink className="w-4 h-4" />
          <span>{t.openInMaps}</span>
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative h-[360px] md:h-[420px] w-full rounded-xl overflow-hidden border border-token bg-elevated">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={[ATTRIBUTION_ID]}
          center={cameraProps.center}
          zoom={cameraProps.zoom}
          onCameraChanged={handleCameraChanged}
          colorScheme={resolvedDark ? 'DARK' : 'LIGHT'}
          gestureHandling="cooperative"
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={true}
          className="w-full h-full"
        >
          <AdvancedMarker
            ref={salonMarkerRef}
            position={place.location}
            title={place.displayName}
            onClick={() => setInfoOpen((prev) => !prev)}
          >
            <Pin
              background={resolvedDark ? '#D49A3A' : '#B87D24'}
              borderColor={resolvedDark ? '#11100F' : '#FFFFFF'}
              glyphColor={resolvedDark ? '#11100F' : '#FFFFFF'}
            />
          </AdvancedMarker>

          {infoOpen && salonMarker && (
            <InfoWindow
              anchor={salonMarker}
              onCloseClick={() => setInfoOpen(false)}
              maxWidth={260}
            >
              <div className="text-neutral-900 space-y-1.5 pr-1">
                <p className="font-semibold text-sm leading-snug">{place.displayName}</p>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {place.formattedAddress}
                </p>
                <a
                  href={mapsOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline pt-0.5"
                >
                  <span>{t.openInMaps}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </InfoWindow>
          )}

          {userLocation && (
            <AdvancedMarker position={userLocation} title={t.youAreHere}>
              <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>

      {/* Interactive Directions Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRequestDirections}
            disabled={routeLoading}
            className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm min-h-[42px]"
          >
            {routeLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
            <span>
              {routeLoading
                ? userLocation
                  ? t.updatingRoute
                  : t.findingRoute
                : t.getDirections}
            </span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm min-h-[42px]"
          >
            <Crosshair className="w-4 h-4 text-accent" />
            <span>{t.recenter}</span>
          </button>

          <a
            href={externalDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm min-h-[42px]"
          >
            <ExternalLink className="w-4 h-4 text-accent" />
            <span>{t.openInMaps}</span>
          </a>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              {id: 'DRIVING', label: t.drive, Icon: Car},
              {id: 'TWO_WHEELER', label: t.twoWheeler, Icon: Bike},
              {id: 'WALKING', label: t.walk, Icon: Footprints},
            ] as const
          ).map(({id, label, Icon}) => {
            const active = travelMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTravelModeChange(id)}
                disabled={routeLoading}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors min-h-[38px] ${
                  active
                    ? 'bg-accent-soft border-accent text-accent'
                    : 'bg-surface border-token text-ink-muted hover:text-ink hover:bg-elevated'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {routeSummary && (
        <div className="rounded-xl border border-token bg-elevated/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {t.distanceLabel}
              </p>
              <p className="text-base font-bold font-mono-num text-ink">
                {formatDistance(routeSummary.distanceMeters, lang)}
              </p>
            </div>
            <div className="w-px h-7 bg-[var(--border)]" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {t.etaLabel}
              </p>
              <p className="text-base font-bold font-mono-num text-accent">
                {formatDuration(routeSummary.durationMillis, lang)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearRoute}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink px-2.5 py-1.5 rounded-lg hover:bg-surface transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.clearRoute}</span>
          </button>
        </div>
      )}

      {routeError && (
        <p className="text-xs font-medium text-[var(--status-warn)]">{routeError}</p>
      )}

      <p className="text-[11px] text-ink-muted">{t.privacyNote}</p>
    </div>
  );
};

export const SalonGoogleMap: React.FC<SalonGoogleMapProps> = ({
  brandName,
  displayBrand,
  address,
  displayAddress,
  lang,
  resolvedDark,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';
  const [providerLang] = useState<'en' | 'mr'>(() => (lang === 'mr' ? 'mr' : 'en'));
  const t = COPY[lang];
  const externalSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${brandName}, ${address}`
  )}`;

  return (
    <section className="card-surface p-5 md:p-7 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-accent">{t.sectionKicker}</p>
          <h2 className="text-2xl font-bold text-ink mt-0.5">{t.sectionTitle}</h2>
          <p className="text-xs md:text-sm text-ink-muted mt-1">{displayAddress}</p>
        </div>
      </div>

      {!apiKey ? (
        <div className="h-[220px] w-full rounded-xl border border-token bg-elevated/50 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <MapPin className="w-6 h-6 text-accent" />
          <p className="text-sm text-ink-muted max-w-md">{t.missingKey}</p>
          <a
            href={externalSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm min-h-[42px]"
          >
            <ExternalLink className="w-4 h-4" />
            <span>{t.openInMaps}</span>
          </a>
        </div>
      ) : (
        <APIProvider apiKey={apiKey} language={providerLang} region="IN">
          <InnerMapView
            brandName={brandName}
            displayBrand={displayBrand}
            address={address}
            displayAddress={displayAddress}
            lang={lang}
            resolvedDark={resolvedDark}
            externalSearchUrl={externalSearchUrl}
          />
        </APIProvider>
      )}
    </section>
  );
};
