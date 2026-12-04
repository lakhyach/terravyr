import tempfile
import unittest
from pathlib import Path

from scripts.blender.config import load_generator_config
from scripts.blender.ids import StableIdRegistry
from scripts.blender.manifest import build_manifest


class ConfigTests(unittest.TestCase):
    def test_loads_seed_profile_and_hashes(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "masterplan.yaml").write_text("version: test\ngenerator:\n  seed: 7\n", encoding="utf-8")
            (root / "assets.yaml").write_text("version: assets\nassets: {}\n", encoding="utf-8")
            (root / "roads.yaml").write_text("version: roads\nroads: {}\n", encoding="utf-8")
            (root / "workers.yaml").write_text("version: workers\nworkers: {}\n", encoding="utf-8")
            (root / "districts.yaml").write_text("version: districts\ndistricts: {}\n", encoding="utf-8")
            (root / "build_profiles.yaml").write_text("version: profiles\nprofiles:\n  development:\n    maxFileSizeMB: 16\n", encoding="utf-8")
            (root / "cameras.yaml").write_text("version: cameras\ncameras: {}\n", encoding="utf-8")
            (root / "export.yaml").write_text("version: export\nexport:\n  model: out.glb\n  manifest: out.json\n", encoding="utf-8")

            loaded = load_generator_config(root, "development")

        self.assertEqual(loaded.seed, 7)
        self.assertEqual(loaded.profile_name, "development")
        self.assertEqual(loaded.files["masterplan.yaml"].version, "test")
        self.assertEqual(len(loaded.files["assets.yaml"].sha256), 64)


class IdAndManifestTests(unittest.TestCase):
    def test_stable_ids_are_deterministic(self):
        first = StableIdRegistry(seed=123)
        second = StableIdRegistry(seed=123)
        self.assertEqual(first.next_id("TRUCK"), "TRUCK_001")
        self.assertEqual(first.next_id("TRUCK"), "TRUCK_002")
        self.assertEqual(second.next_id("TRUCK"), "TRUCK_001")

    def test_manifest_contains_seed_config_and_statistics(self):
        class FileInfo:
            version = "v1"
            sha256 = "a" * 64

        manifest = build_manifest(
            generator_version="2.0.0",
            seed=77,
            profile_name="development",
            files={"masterplan.yaml": FileInfo()},
            model_path="public/terravyr_twin_next.glb",
            validation={"passed": True, "errors": [], "warnings": []},
            statistics={"nodes": 1, "materials": 1, "textures": 0, "animations": 0, "fileSizeMB": 0},
            districts={"proof": {"id": "proof"}},
            cameras={"hero": {"fov": 42}},
        )
        self.assertEqual(manifest["seed"], 77)
        self.assertEqual(manifest["config"]["masterplan.yaml"]["sha256"], "a" * 64)
        self.assertEqual(manifest["statistics"]["nodes"], 1)


if __name__ == "__main__":
    unittest.main()
