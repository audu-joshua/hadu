export function getCreateEventReturnPath(value: string | string[] | undefined) {
  if (typeof value !== "string") {
    return undefined;
  }

  try {
    const url = new URL(value, "https://hadu.invalid");
    if (
      url.origin !== "https://hadu.invalid" ||
      !/^\/create-event\/review\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
        url.pathname,
      )
    ) {
      return undefined;
    }

    return url.pathname;
  } catch {
    return undefined;
  }
}

export function getAuthenticatedDestination(returnTo?: string) {
  return returnTo ?? "/dashboard";
}

export function getSafeAuthReturnPath(value: string | string[] | undefined) {
  const createEventPath = getCreateEventReturnPath(value);
  if (createEventPath) {
    return createEventPath;
  }
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const url = new URL(value, "https://hadu.invalid");
    if (
      url.origin === "https://hadu.invalid" &&
      /^\/dashboard\/team\/accept\/[A-Za-z0-9-]{20,160}$/i.test(
        url.pathname,
      )
    ) {
      return url.pathname;
    }
  } catch {}
  return undefined;
}
