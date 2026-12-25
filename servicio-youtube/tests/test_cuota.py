from servicio_youtube.cuota import CuotaDiaria


def test_la_cuota_se_reinicia_al_cambiar_el_dia(tmp_path) -> None:
    reloj = {"t": 1_700_000_000.0}
    cuota = CuotaDiaria(100, tmp_path / "cuota-diaria.json", ahora=lambda: reloj["t"])
    cuota.sumar(80)
    assert cuota.agotada() is False
    assert not cuota.cabe(30)
    reloj["t"] += 2 * 24 * 3600
    assert cuota.agotada() is False
    assert cuota.cabe(30)
    otra = CuotaDiaria(100, tmp_path / "cuota-diaria.json", ahora=lambda: reloj["t"])
    assert otra.bytes == 0
