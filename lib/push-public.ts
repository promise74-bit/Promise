// The only push value that is safe to ship to browsers (it is public by design).
// Client components import from here so the private key in push-config.ts never reaches the browser bundle.
export const VAPID_PUBLIC_KEY = 'BLWrydIIJmQc6vg7gpy0qABNQ0t50yAUiOxMseC-wBm19hMccK8sExvPUvo43sa2velnWwP6whjo9cFyYzPoPXw';
