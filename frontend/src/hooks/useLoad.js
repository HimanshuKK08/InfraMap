import { useEffect, useState } from 'react';

// Loads data when the component appears and again whenever `key` changes, for
// example useLoad(() => getTeam(teamId), teamId). reload() keeps showing the
// current data until the new data arrives.
export default function useLoad(load, key = '') {
  const [result, setResult] = useState({ key });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    load().then(
      (data) => !ignore && setResult({ key, data }),
      (error) => !ignore && setResult({ key, error })
    );
    return () => {
      ignore = true;
    };
  }, [key, version]);

  // Never show the previous page's data under a new key.
  const { data, error } = result.key === key ? result : {};
  return { data, error, reload: () => setVersion((current) => current + 1) };
}
