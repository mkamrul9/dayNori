import { useEffect, useState } from 'react';
import type { ServiceCapabilities } from '@daynori/contracts';
import type { DaynoriApiClient } from '@daynori/api-client';

/** Assume a feature works until the service says otherwise; an action can explain itself. */
const ASSUMED: ServiceCapabilities = { files: true, expenses: true, webPush: true };
let known: ServiceCapabilities | null = null;

export function useServiceCapabilities(
  client: Pick<DaynoriApiClient, 'getServiceCapabilities'> | null | undefined
): ServiceCapabilities {
  const [capabilities, setCapabilities] = useState(known ?? ASSUMED);
  useEffect(() => {
    if (known || !client?.getServiceCapabilities) return;
    let active = true;
    client
      .getServiceCapabilities()
      .then((response) => {
        known = response.data;
        if (active) setCapabilities(response.data);
      })
      .catch(() => undefined); // Offline: the next screen asks again.
    return () => {
      active = false;
    };
  }, [client]);
  return capabilities;
}
