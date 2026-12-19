"use client";

import { useEffect, useRef } from "react";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type GeoJSONSource,
  type MapMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { CampusBoundaryGeoJson, Landmark, LandmarkCategory } from "@/types/digiyak";

const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

const CATEGORY_COLORS: Record<LandmarkCategory, string> = {
  HOSTEL: "#10b981",
  FOOD_COURT: "#f59e0b",
  LECTURE_HALL: "#38bdf8",
  LIBRARY: "#a78bfa",
  CAMPUS_GATE: "#f43f5e",
  LANDMARK: "#64748b",
};

interface CampusMapProps {
  centerLat: number;
  centerLng: number;
  boundary?: CampusBoundaryGeoJson | null;
  landmarks?: Landmark[];
  pickupLandmarkId?: string;
  dropoffLandmarkId?: string;
  pickupCoords?: { lat: number; lng: number } | null;
  dropoffCoords?: { lat: number; lng: number } | null;
  runnerPosition?: { lat: number; lng: number } | null;
  droppedPin?: { lat: number; lng: number } | null;
  onSelectLandmark?: (landmark: Landmark) => void;
  onMapClick?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

export function CampusMap({
  centerLat,
  centerLng,
  boundary,
  landmarks = [],
  pickupLandmarkId,
  dropoffLandmarkId,
  pickupCoords,
  dropoffCoords,
  runnerPosition,
  droppedPin,
  onSelectLandmark,
  onMapClick,
  heightClassName = "h-64",
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const initialCenterRef = useRef<{ lat: number; lng: number }>({ lat: centerLat, lng: centerLng });
  const markersRef = useRef<Marker[]>([]);
  const customPickupMarkerRef = useRef<Marker | null>(null);
  const customDropoffMarkerRef = useRef<Marker | null>(null);
  const runnerMarkerRef = useRef<Marker | null>(null);
  const droppedPinMarkerRef = useRef<Marker | null>(null);
  const onSelectRef = useRef(onSelectLandmark);
  const onMapClickRef = useRef(onMapClick);

  useEffect(() => {
    onSelectRef.current = onSelectLandmark;
    onMapClickRef.current = onMapClick;
  }, [onSelectLandmark, onMapClick]);

  // Initialize MapLibre instance once with reliable OSM raster tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: OSM_RASTER_STYLE,
      center: [initialCenterRef.current.lng, initialCenterRef.current.lat],
      zoom: 11,
      attributionControl: { compact: true },
    });

    map.addControl(new NavigationControl({ showCompass: false }), "top-right");

    map.on("click", (e: MapMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(
          Number(e.lngLat.lat.toFixed(6)),
          Number(e.lngLat.lng.toFixed(6))
        );
      }
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      customPickupMarkerRef.current?.remove();
      customPickupMarkerRef.current = null;
      customDropoffMarkerRef.current?.remove();
      customDropoffMarkerRef.current = null;
      runnerMarkerRef.current?.remove();
      runnerMarkerRef.current = null;
      droppedPinMarkerRef.current?.remove();
      droppedPinMarkerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Re-center smoothly when campus/hub center changes without tearing down map instance
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const prev = initialCenterRef.current;
    if (prev.lat !== centerLat || prev.lng !== centerLng) {
      initialCenterRef.current = { lat: centerLat, lng: centerLng };
      map.easeTo({ center: [centerLng, centerLat], duration: 400 });
    }
  }, [centerLat, centerLng]);

  // Resolve active pickup & dropoff coordinates
  const pickupLm = landmarks.find((l) => l.id === pickupLandmarkId);
  const dropoffLm = landmarks.find((l) => l.id === dropoffLandmarkId);
  const resolvedPickup = pickupCoords ?? (pickupLm ? { lat: pickupLm.lat, lng: pickupLm.lng } : null);
  const resolvedDropoff = dropoffCoords ?? (dropoffLm ? { lat: dropoffLm.lat, lng: dropoffLm.lng } : null);

  // Render boundary & pickup-to-dropoff route line
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncLayers = () => {
      if (boundary) {
        const boundaryData =
          boundary.type === "Polygon"
            ? { type: "Feature" as const, geometry: boundary, properties: {} }
            : boundary;

        const existingBoundary = map.getSource("campus-boundary") as GeoJSONSource | undefined;
        const geoData = boundaryData as unknown as Parameters<GeoJSONSource["setData"]>[0];
        if (existingBoundary) {
          existingBoundary.setData(geoData);
        } else {
          map.addSource("campus-boundary", {
            type: "geojson",
            data: geoData,
          });
          map.addLayer({
            id: "campus-boundary-fill",
            type: "fill",
            source: "campus-boundary",
            paint: { "fill-color": "#10b981", "fill-opacity": 0.05 },
          });
          map.addLayer({
            id: "campus-boundary-line",
            type: "line",
            source: "campus-boundary",
            paint: {
              "line-color": "#10b981",
              "line-width": 2,
              "line-dasharray": [3, 2],
            },
          });
        }
      }

      const routeFeature = {
        type: "FeatureCollection" as const,
        features:
          resolvedPickup && resolvedDropoff
            ? [
                {
                  type: "Feature" as const,
                  properties: {},
                  geometry: {
                    type: "LineString" as const,
                    coordinates: [
                      [resolvedPickup.lng, resolvedPickup.lat],
                      [resolvedDropoff.lng, resolvedDropoff.lat],
                    ],
                  },
                },
              ]
            : [],
      };

      const existingRoute = map.getSource("delivery-route") as GeoJSONSource | undefined;
      const routeData = routeFeature as unknown as Parameters<GeoJSONSource["setData"]>[0];
      if (existingRoute) {
        existingRoute.setData(routeData);
      } else {
        map.addSource("delivery-route", {
          type: "geojson",
          data: routeData,
        });
        map.addLayer({
          id: "delivery-route-line",
          type: "line",
          source: "delivery-route",
          paint: {
            "line-color": "#10b981",
            "line-width": 4,
            "line-opacity": 0.9,
          },
        });
      }
    };

    if (map.isStyleLoaded()) {
      syncLayers();
    } else {
      map.once("load", syncLayers);
    }

    if (resolvedPickup && resolvedDropoff) {
      const bounds = new LngLatBounds(
        [resolvedPickup.lng, resolvedPickup.lat],
        [resolvedPickup.lng, resolvedPickup.lat]
      );
      bounds.extend([resolvedDropoff.lng, resolvedDropoff.lat]);
      map.fitBounds(bounds, { padding: 56, maxZoom: 14, duration: 500 });
    }
  }, [boundary, resolvedPickup, resolvedDropoff]);

  // Render clickable landmark markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = landmarks.map((lm) => {
      const isPickup = !pickupCoords && lm.id === pickupLandmarkId;
      const isDropoff = !dropoffCoords && lm.id === dropoffLandmarkId;

      const el = document.createElement("button");
      el.type = "button";
      el.title = lm.name;
      el.className = "flex items-center justify-center rounded-full border-2 border-zinc-950 shadow-lg transition-transform hover:scale-110";
      el.style.width = isPickup || isDropoff ? "28px" : "18px";
      el.style.height = isPickup || isDropoff ? "28px" : "18px";
      el.style.backgroundColor = isPickup
        ? "#10b981"
        : isDropoff
          ? "#f59e0b"
          : CATEGORY_COLORS[lm.category] || "#64748b";
      el.style.color = "#09090b";
      el.style.fontSize = "11px";
      el.style.fontWeight = "800";
      el.textContent = isPickup ? "P" : isDropoff ? "D" : "";

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectRef.current?.(lm);
      });

      const popupEl = document.createElement("div");
      popupEl.style.color = "#18181b";
      popupEl.style.fontSize = "12px";
      popupEl.style.fontWeight = "600";
      popupEl.textContent = lm.name;
      const popup = new Popup({ offset: 14, closeButton: false }).setDOMContent(popupEl);

      return new Marker({ element: el })
        .setLngLat([lm.lng, lm.lat])
        .setPopup(popup)
        .addTo(map);
    });
  }, [landmarks, pickupLandmarkId, dropoffLandmarkId, pickupCoords, dropoffCoords]);

  // Render custom pickup pin when user clicks directly on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pickupCoords) {
      customPickupMarkerRef.current?.remove();
      customPickupMarkerRef.current = null;
      return;
    }

    if (!customPickupMarkerRef.current) {
      const el = document.createElement("div");
      el.className =
        "flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-950 bg-emerald-500 text-[11px] font-extrabold text-zinc-950 shadow-lg";
      el.textContent = "P";
      customPickupMarkerRef.current = new Marker({ element: el })
        .setLngLat([pickupCoords.lng, pickupCoords.lat])
        .addTo(map);
    } else {
      customPickupMarkerRef.current.setLngLat([pickupCoords.lng, pickupCoords.lat]);
    }
  }, [pickupCoords]);

  // Render custom dropoff pin when user clicks directly on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!dropoffCoords) {
      customDropoffMarkerRef.current?.remove();
      customDropoffMarkerRef.current = null;
      return;
    }

    if (!customDropoffMarkerRef.current) {
      const el = document.createElement("div");
      el.className =
        "flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-950 bg-amber-400 text-[11px] font-extrabold text-zinc-950 shadow-lg";
      el.textContent = "D";
      customDropoffMarkerRef.current = new Marker({ element: el })
        .setLngLat([dropoffCoords.lng, dropoffCoords.lat])
        .addTo(map);
    } else {
      customDropoffMarkerRef.current.setLngLat([dropoffCoords.lng, dropoffCoords.lat]);
    }
  }, [dropoffCoords]);

  // Render live animated runner marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!runnerPosition) {
      runnerMarkerRef.current?.remove();
      runnerMarkerRef.current = null;
      return;
    }

    if (!runnerMarkerRef.current) {
      const el = document.createElement("div");
      el.className =
        "flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-[10px] font-bold text-zinc-950 shadow-xl ring-4 ring-emerald-500/35";
      el.textContent = "R";
      runnerMarkerRef.current = new Marker({ element: el })
        .setLngLat([runnerPosition.lng, runnerPosition.lat])
        .addTo(map);
    } else {
      runnerMarkerRef.current.setLngLat([runnerPosition.lng, runnerPosition.lat]);
    }
  }, [runnerPosition]);

  // Render admin dropped pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!droppedPin) {
      droppedPinMarkerRef.current?.remove();
      droppedPinMarkerRef.current = null;
      return;
    }

    if (!droppedPinMarkerRef.current) {
      const el = document.createElement("div");
      el.className =
        "h-5 w-5 rounded-full border-2 border-white bg-rose-500 shadow-lg ring-4 ring-rose-500/30";
      droppedPinMarkerRef.current = new Marker({ element: el })
        .setLngLat([droppedPin.lng, droppedPin.lat])
        .addTo(map);
    } else {
      droppedPinMarkerRef.current.setLngLat([droppedPin.lng, droppedPin.lat]);
    }
  }, [droppedPin]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 ${heightClassName}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-2 left-2 flex flex-wrap gap-1.5 rounded-lg bg-zinc-950/80 px-2 py-1 text-[10px] text-zinc-300 backdrop-blur">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pickup
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber-400" /> Dropoff
        </span>
        {runnerPosition && (
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-white ring-2 ring-emerald-500" /> Runner
          </span>
        )}
      </div>
    </div>
  );
}
