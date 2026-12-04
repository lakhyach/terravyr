import unittest

from scripts.blender.assets import AssetRegistry
from scripts.blender.validation import ValidationReport


class AssetRegistryTests(unittest.TestCase):
    def test_required_missing_without_fallback_is_error(self):
        registry = AssetRegistry({"assets": {"factory_large": {"path": "missing.glb", "required": True, "fallback": None}}})
        resolved = registry.resolve("factory_large")
        self.assertFalse(resolved.ok)
        self.assertEqual(resolved.severity, "critical")

    def test_optional_missing_without_fallback_is_warning(self):
        registry = AssetRegistry({"assets": {"flower": {"path": "missing.glb", "required": False, "fallback": None}}})
        resolved = registry.resolve("flower")
        self.assertTrue(resolved.ok)
        self.assertEqual(resolved.severity, "warning")

    def test_missing_required_uses_valid_fallback(self):
        registry = AssetRegistry(
            {
                "assets": {
                    "factory_large": {"path": "missing.glb", "required": True, "fallback": "proof_cube"},
                    "proof_cube": {"path": "generated", "required": True, "fallback": None},
                }
            }
        )
        resolved = registry.resolve("factory_large")
        self.assertTrue(resolved.ok)
        self.assertEqual(resolved.asset_key, "proof_cube")
        self.assertEqual(resolved.severity, "warning")


class ValidationReportTests(unittest.TestCase):
    def test_critical_failure_blocks_build(self):
        report = ValidationReport()
        report.critical("duplicate_ids", "Duplicate ID TRUCK_001")
        self.assertFalse(report.passed)
        self.assertEqual(report.as_dict()["errors"][0]["gate"], "duplicate_ids")

    def test_warnings_do_not_block_build(self):
        report = ValidationReport()
        report.warning("optional_texture", "Optional texture missing")
        self.assertTrue(report.passed)
        self.assertEqual(report.as_dict()["warnings"][0]["gate"], "optional_texture")


if __name__ == "__main__":
    unittest.main()
