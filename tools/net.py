"""Download helper shared by the generators.

get(url) returns the bytes of a file. A file that does not exist (404) raises FileNotFoundError, so a caller can treat it
as "not there"; any other failure is retried and then raised as RuntimeError, so a run never ends "successfully"
with half of the files missing because the connection dropped for a moment."""
import time
import urllib.error
import urllib.request


def get(url, tries=3):
    last = None
    for k in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise FileNotFoundError(url) from e
            last = e
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = e
        time.sleep(2 * (k + 1))
    raise RuntimeError(f"download failed after {tries} tries: {url}: {last}")
