import unittest

from scripts.blender.yaml_loader import parse_yaml_text


class YamlLoaderTests(unittest.TestCase):
    def test_nested_mapping_and_list(self):
        doc = """
version: 2026.07.02
generator:
  seed: 123456
profiles:
  - preview
  - development
enabled: true
count: 4
"""
        parsed = parse_yaml_text(doc)
        self.assertEqual(parsed["version"], "2026.07.02")
        self.assertEqual(parsed["generator"]["seed"], 123456)
        self.assertEqual(parsed["profiles"], ["preview", "development"])
        self.assertIs(parsed["enabled"], True)
        self.assertEqual(parsed["count"], 4)

    def test_inline_empty_map(self):
        parsed = parse_yaml_text("validation:\n  errors: []\n")
        self.assertEqual(parsed["validation"]["errors"], [])

    def test_float_scalar(self):
        parsed = parse_yaml_text("camera:\n  fov: 42.5\n")
        self.assertEqual(parsed["camera"]["fov"], 42.5)


if __name__ == "__main__":
    unittest.main()
