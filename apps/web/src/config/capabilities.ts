'use client';

import { useEffect, useState } from 'react';
import { ServiceCapabilitiesResponseSchema, type ServiceCapabilities } from '@daynori/contracts';

/**
 * Until the service answers, assume a feature works: an action that turns out to be
 * unavailable explains itself, while a hidden one looks broken to the person using it.
 */
const ASSUMED: ServiceCapabilities = { files: true, expenses: true, webPush: true };

let known: ServiceCapabilities | null = null;
let pending: Promise<ServiceCapabilities | null> | null = null;

function load(): Promise<ServiceCapabilities | null> {
  pending ??= fetch('/api/v1/public/capabilities')
    .then(async (res) => {
      if (!res.ok) return null;
      known = ServiceCapabilitiesResponseSchema.parse(await res.json()).data;
      return known;
    })
    .catch(() => null)
    .finally(() => {
      // An unreachable server is not an answer; the next screen asks again.
      pending = null;
    });
  return pending;
}

export function useServiceCapabilities(): ServiceCapabilities {
  const [capabilities, setCapabilities] = useState(known ?? ASSUMED);
  useEffect(() => {
    if (known) return;
    let active = true;
    void load().then((answer) => {
      if (active && answer) setCapabilities(answer);
    });
    return () => {
      active = false;
    };
  }, []);
  return capabilities;
}
