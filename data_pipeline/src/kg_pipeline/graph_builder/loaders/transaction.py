from contextlib import contextmanager
import threading

_guard = threading.Lock()
_locks = {}

@contextmanager
def publication_lock(workspace):
    with _guard:
        lock = _locks.setdefault(str(workspace), threading.Lock())
    if not lock.acquire(blocking=False):
        raise RuntimeError("synchronization already in progress for this workspace")
    try:
        yield
    finally:
        lock.release()
