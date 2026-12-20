"""CI only. Register Core's own Ingress view without a managed HAOS host."""

from homeassistant.components.hassio.handler import SupervisorConnection
from homeassistant.components.hassio.ingress import HassIOIngress
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from yarl import URL


async def async_setup(hass, config):
    """Send Core's Ingress traffic to the disposable Supervisor fixture."""
    connection = SupervisorConnection(
        session=async_get_clientsession(hass), base_url=URL("http://supervisor:8080")
    )
    hass.http.register_view(HassIOIngress(connection))
    return True
