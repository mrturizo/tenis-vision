class ErrorConfig(Exception):
    """Una variable de entorno no se puede usar."""


class Rechazo(Exception):
    """El video no se descarga. `codigo` es estable para las pruebas."""

    def __init__(self, codigo: str, mensaje: str) -> None:
        self.codigo = codigo
        super().__init__(mensaje)
