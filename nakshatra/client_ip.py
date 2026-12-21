"""Resolve the real client IP for rate limiting and guest AI quotas.

Forwarded headers are used only when the direct TCP peer is a trusted proxy
(loopback, private networks, or extra CIDRs in ``TRUSTED_PROXIES``). Only the
right-most ``X-Forwarded-For`` entry is trusted, because the closest proxy
appends the address it observed while entries to its left can be supplied by
the client. A public caller hitting the API directly cannot spoof its IP.
"""

from __future__ import annotations

import ipaddress
import os
from functools import lru_cache

from starlette.requests import Request

_IPAddress = ipaddress.IPv4Address | ipaddress.IPv6Address
_IPNetwork = ipaddress.IPv4Network | ipaddress.IPv6Network

_DEFAULT_TRUSTED_PROXIES = (
    "127.0.0.0/8",
    "::1/128",
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "fc00::/7",
)


def _parse_ip(raw: str) -> _IPAddress | None:
    """Parse an IP that may carry brackets or a port; return None if invalid."""
    value = raw.strip()
    if not value:
        return None
    if value.startswith("["):
        end = value.find("]")
        if end < 0:
            return None
        value = value[1:end]
    elif "." in value and value.count(":") == 1:
        host, _, port = value.rpartition(":")
        if port.isdigit():
            value = host
    try:
        return ipaddress.ip_address(value)
    except ValueError:
        return None


@lru_cache(maxsize=8)
def _trusted_networks(extra: str) -> tuple[_IPNetwork, ...]:
    networks: list[_IPNetwork] = []
    items = (*_DEFAULT_TRUSTED_PROXIES, *(part.strip() for part in extra.split(",")))
    for item in items:
        if not item:
            continue
        try:
            networks.append(ipaddress.ip_network(item, strict=False))
        except ValueError:
            continue
    return tuple(networks)


def is_trusted_proxy(host: str) -> bool:
    """Return True when ``host`` is a configured/known reverse proxy address."""
    ip = _parse_ip(host)
    if ip is None:
        return False
    networks = _trusted_networks(os.environ.get("TRUSTED_PROXIES", ""))
    return any(ip in net for net in networks if ip.version == net.version)


def get_client_ip(request: Request) -> str:
    """Return the client IP for ``request`` without trusting client headers."""
    peer = request.client.host if request.client else "127.0.0.1"
    if not is_trusted_proxy(peer):
        return peer

    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        ip = _parse_ip(forwarded.rsplit(",", 1)[-1])
        if ip is not None:
            return str(ip)

    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        ip = _parse_ip(real_ip)
        if ip is not None:
            return str(ip)

    return peer
