import os
import random
from gevent.lock import Semaphore
from locust import HttpUser, task, between, events

SOCIOS_HOST = os.getenv("SOCIOS_HOST", "http://localhost:8080")
SOCIOS_API_BASE = os.getenv("SOCIOS_API_BASE", "/api/socios")
CUENTAS_BASE_URL = os.getenv("CUENTAS_BASE_URL", "http://localhost:3000/cuentas")

_inconsistencias = {"total_eliminaciones": 0, "detectadas": 0}
_lock = Semaphore()


def _registrar_inconsistencia():
    with _lock:
        _inconsistencias["detectadas"] += 1


def _registrar_eliminacion():
    with _lock:
        _inconsistencias["total_eliminaciones"] += 1


@events.quitting.add_listener
def _(environment, **kwargs):
    total = _inconsistencias["total_eliminaciones"]
    detectadas = _inconsistencias["detectadas"]
    print("\n=== Reporte de inconsistencias ===")
    print(f"Eliminaciones exitosas: {total}")
    print(f"Inconsistencias detectadas: {detectadas}")


class SocioDeleteUser(HttpUser):
    host = SOCIOS_HOST
    wait_time = between(0.1, 0.5)

    socio_ids = []
    socio_ids_lock = Semaphore()

    def on_start(self):
        if self.socio_ids:
            return

        with self.socio_ids_lock:
            if self.socio_ids:
                return

            response = self.client.get(SOCIOS_API_BASE, name="socios_list")
            if response.status_code != 200:
                response.failure("No se pudo obtener la lista de socios")
                return

            socios = response.json()
            self.socio_ids = [socio.get("id") for socio in socios if socio.get("id")]

    @task
    def eliminar_socio(self):
        if not self.socio_ids:
            return

        socio_id = random.choice(self.socio_ids)
        delete_path = f"{SOCIOS_API_BASE}/{socio_id}"

        with self.client.delete(delete_path, name="socios_delete", catch_response=True) as response:
            if response.status_code in (200, 204):
                _registrar_eliminacion()
                cuentas_url = f"{CUENTAS_BASE_URL}/socio/{socio_id}"
                cuentas_response = self.client.get(cuentas_url, name="cuentas_por_socio")

                if cuentas_response.status_code == 200:
                    cuentas = cuentas_response.json()
                    tiene_activas = any(
                        cuenta.get("estado") == "ACTIVA" for cuenta in cuentas
                    )
                    if tiene_activas:
                        _registrar_inconsistencia()
                        response.failure("Socio eliminado con cuentas activas")
                return

            if response.status_code in (404, 409):
                return

            response.failure(f"Error inesperado: {response.status_code}")
