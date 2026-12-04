"""Terravyr next-generation digital twin generator.

Phase 1 builds a deterministic proof scene and manifest at:
  public/terravyr_twin_next.glb
  public/terravyr_twin_next.manifest.json
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG_DIR = Path(__file__).resolve().parent / "config"
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from scripts.blender.config import load_generator_config
from scripts.blender.cameras import camera_manifest
from scripts.blender.exporter import export_glb
from scripts.blender.manifest import build_manifest, write_manifest
from scripts.blender.validation import ValidationReport
from scripts.blender.assets import AssetRegistry
from scripts.blender.generator.phase4_audit import build_asset_audit
from scripts.blender.runtime.composer import build_phase5_outputs


def cli_args(argv: list[str] | None = None) -> list[str]:
    raw = list(sys.argv[1:] if argv is None else argv)
    if "--" in raw:
        return raw[raw.index("--") + 1:]
    return raw


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build Terravyr next-generation twin artifacts.")
    parser.add_argument("--profile", default="development", choices=["preview", "development", "production", "cinematic"])
    parser.add_argument("--config-dir", default=str(DEFAULT_CONFIG_DIR))
    parser.add_argument("--out", default=str(ROOT / "public" / "terravyr_twin_next.glb"))
    parser.add_argument("--manifest", default=str(ROOT / "public" / "terravyr_twin_next.manifest.json"))
    parser.add_argument("--dry-run", action="store_true", help="Load config and write manifest without exporting GLB.")
    parser.add_argument("--scene", default="proof", choices=["proof", "terrain", "debug-terrain", "roads", "debug-roads", "rail", "debug-rail", "districts", "debug-masterplan", "manufacturing", "warehouses", "marine", "utilities", "administration", "vegetation", "population", "lighting", "composite", "phase4", "phase5", "debug-phase4-masterplan"])
    parser.add_argument("--lighting-profile", default="midday", choices=["morning", "midday", "golden_hour", "overcast", "night", "executive"])
    parser.add_argument("--camera-preset", default="dashboard", choices=["dashboard", "risk_intelligence", "executive", "marketing_hero", "screenshot", "cinematic_orbit"])
    return parser.parse_args(cli_args())


def main() -> int:
    args = parse_args()
    config = load_generator_config(args.config_dir, args.profile)
    validation = ValidationReport()
    max_file_size = config.profile.get("maxFileSizeMB")
    if max_file_size is None:
        validation.critical("profile_budget", f"Profile {config.profile_name} has no maxFileSizeMB budget")

    statistics = {
        "nodes": 0,
        "materials": 0,
        "textures": 0,
        "animations": 0,
        "fileSizeMB": 0,
        "budgetFileSizeMB": max_file_size or 0,
    }
    if not args.dry_run:
        import bpy

        if args.scene == "proof":
            from scripts.blender.scene import create_proof_scene
            statistics.update(create_proof_scene(bpy, config.seed))
        elif args.scene == "terrain":
            from scripts.blender.scene import create_terrain_scene
            statistics.update(create_terrain_scene(bpy, config.seed))
        elif args.scene == "debug-terrain":
            from scripts.blender.scene import create_terrain_debug
            statistics.update(create_terrain_debug(bpy, config.seed))
        elif args.scene == "roads":
            from scripts.blender.scene import create_roads_scene
            statistics.update(create_roads_scene(bpy, config.seed))
        elif args.scene == "debug-roads":
            from scripts.blender.scene import create_roads_debug
            statistics.update(create_roads_debug(bpy, config.seed))
        elif args.scene == "rail":
            from scripts.blender.scene import create_rail_scene
            statistics.update(create_rail_scene(bpy, config.seed))
        elif args.scene == "debug-rail":
            from scripts.blender.scene import create_rail_debug
            statistics.update(create_rail_debug(bpy, config.seed))
        elif args.scene == "districts":
            from scripts.blender.scene import create_districts_scene
            statistics.update(create_districts_scene(bpy, config.seed))
        elif args.scene == "debug-masterplan":
            from scripts.blender.scene import create_districts_debug
            statistics.update(create_districts_debug(bpy, config.seed))
        elif args.scene == "manufacturing":
            from scripts.blender.scene import create_manufacturing_scene
            statistics.update(create_manufacturing_scene(bpy, config.seed))
        elif args.scene == "warehouses":
            from scripts.blender.scene import create_warehouses_scene
            statistics.update(create_warehouses_scene(bpy, config.seed))
        elif args.scene == "marine":
            from scripts.blender.scene import create_marine_scene
            statistics.update(create_marine_scene(bpy, config.seed))
        elif args.scene == "utilities":
            from scripts.blender.scene import create_utilities_scene
            statistics.update(create_utilities_scene(bpy, config.seed))
        elif args.scene == "administration":
            from scripts.blender.scene import create_administration_scene
            statistics.update(create_administration_scene(bpy, config.seed))
        elif args.scene == "population":
            from scripts.blender.scene import create_population_scene
            statistics.update(create_population_scene(bpy, config.seed))
        elif args.scene == "vegetation":
            from scripts.blender.scene import create_vegetation_scene
            statistics.update(create_vegetation_scene(bpy, config.seed))
        elif args.scene == "lighting":
            from scripts.blender.scene import create_lighting_scene
            statistics.update(create_lighting_scene(bpy, config.seed))
        elif args.scene == "composite":
            from scripts.blender.scene import create_composite_scene
            statistics.update(create_composite_scene(bpy, config.seed))
        elif args.scene == "phase4":
            from scripts.blender.scene import create_phase4_scene
            statistics.update(create_phase4_scene(bpy, config.seed, profile=args.lighting_profile, camera_preset=args.camera_preset))
        elif args.scene == "phase5":
            from scripts.blender.scene import create_phase5_scene
            statistics.update(create_phase5_scene(bpy, config.seed, profile=args.lighting_profile, camera_preset=args.camera_preset))
        elif args.scene == "debug-phase4-masterplan":
            from scripts.blender.scene import create_districts_debug
            statistics.update(create_districts_debug(bpy, config.seed))
        else:
            raise ValueError(f"Unknown scene: {args.scene}")
        statistics["fileSizeMB"] = round(export_glb(bpy, args.out), 3)

    asset_audit = {}
    if not args.dry_run:
        try:
            registry = AssetRegistry(config.data["assets.yaml"])
            asset_audit = build_asset_audit(bpy, registry.audit(), config.seed)
        except Exception:
            pass

    manifest = build_manifest(
        generator_version="2.0.0",
        seed=config.seed,
        profile_name=config.profile_name,
        files=config.files,
        model_path=str(Path(args.out).resolve()),
        validation=validation.as_dict(),
        statistics=statistics,
        districts=config.data["districts.yaml"].get("districts", {}),
        cameras=camera_manifest(config.data["cameras.yaml"]),
        scene=args.scene,
        asset_audit=asset_audit,
        phase="phase4",
    )
    write_manifest(args.manifest, manifest)
    print(f"TERRAVYR_NEXT profile={config.profile_name}")
    print(f"SEED {config.seed}")
    print(f"MANIFEST_WRITTEN {args.manifest}")
    validation.raise_if_failed()
    if args.dry_run:
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
