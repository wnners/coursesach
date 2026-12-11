from app.services.valuation import DEFAULT_SETTINGS, battery_factor, compute


def device(**overrides):
    base = {
        "brand": "Apple",
        "model": "iPhone 13",
        "storage": "128",
        "condition": "good",
        "batteryHealth": 87,
        "screenDamage": "none",
        "bodyDamage": "none",
        "waterDamage": False,
        "functional": True,
    }
    base.update(overrides)
    return base


def test_battery_factor_uses_bands():
    bands = DEFAULT_SETTINGS["batteryDeductions"]
    assert battery_factor(100, bands) == 1.0
    assert battery_factor(87, bands) == 0.95
    assert battery_factor(82, bands) == 0.9
    assert battery_factor(10, bands) == 0.83


def test_compute_applies_condition_and_battery():
    result = compute(300000, device(), DEFAULT_SETTINGS)
    expected = int(300000 * 0.95 * 0.95 * 1.0 * 1.0 // 1000 * 1000)
    assert result["estimate"] == expected
    assert result["factors"]["condition"] == 0.95


def test_fair_condition_factor():
    result = compute(300000, device(condition="fair"), DEFAULT_SETTINGS)
    assert result["factors"]["condition"] == 0.89


def test_range_is_five_percent_below_estimate():
    result = compute(300000, device(), DEFAULT_SETTINGS)
    assert result["rangeHigh"] == result["estimate"]
    assert result["rangeLow"] < result["rangeHigh"]


def test_compute_reduces_for_water_and_faults():
    clean = compute(300000, device(), DEFAULT_SETTINGS)["estimate"]
    damaged = compute(
        300000,
        device(waterDamage=True, functional=False, screenDamage="cracked", bodyDamage="cracked_back"),
        DEFAULT_SETTINGS,
    )["estimate"]
    assert damaged < clean


def test_compute_respects_floor():
    result = compute(
        20000,
        device(condition="fair", batteryHealth=50, screenDamage="cracked", bodyDamage="cracked_back"),
        DEFAULT_SETTINGS,
    )
    assert result["estimate"] >= 15000
    assert result["rangeLow"] >= 15000


def test_floor_to_thousand():
    result = compute(300000, device(), DEFAULT_SETTINGS)
    assert result["estimate"] % 1000 == 0
    assert result["rangeLow"] % 1000 == 0
