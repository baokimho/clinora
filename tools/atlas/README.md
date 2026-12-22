# Atlas asset processing tools

Keep project-owned inspection and processing scripts here, including Blender Python. Version scripts in Git independently of the models and outputs they use.

Read source models from `Clinora-Assets/originals/` without modifying them. Write temporary files and inspection outputs to `Clinora-Assets/working/` and generated GLB/glTF files to `Clinora-Assets/exports/`. Keep those directories outside Git. Document the required tool versions, inputs, and settings in the [asset pipeline](../../docs/atlas-asset-pipeline.md).

## Task 15.2A baseline

Use Blender 5.3.1 with its bundled Python, NumPy, and glTF importer/exporter. Keep the Z-Anatomy 1.0 original and its bundled `Licence.txt` together. The script checks the exact source SHA-256 and the metre unit convention. This run is for internal development and isolated testing.

Run from the repository root in PowerShell:

```powershell
$atlasBlender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$atlasSource = 'Clinora-Assets/originals/Z-Anatomy/Z-Anatomy.blend'
$atlasWorking = 'Clinora-Assets/working'
$atlasOutput = 'Clinora-Assets/exports/z-anatomy-1.0/baseline'
Get-FileHash -Algorithm SHA256 -LiteralPath $atlasSource
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools/atlas/export_baseline.py -- --input $atlasSource `
  --working $atlasWorking --output $atlasOutput *> "$atlasWorking/baseline-blender.log"
$atlasExit = $LASTEXITCODE
Get-FileHash -Algorithm SHA256 -LiteralPath $atlasSource
if ($atlasExit -ne 0) { throw "Atlas baseline failed (Blender exit $atlasExit). See the run log." }
```

The input and both output paths are configurable. Create the working directory before using the log redirection. For a reproduction run, choose a fresh output directory such as `Clinora-Assets/exports/z-anatomy-1.0/baseline-repeat` and a new log filename. Keep existing baselines and compare the recorded inputs, settings, source membership, geometry and alignment metrics, and file digests. Export durations may differ.

The pipeline resolves the two named full-body collections in the source scene. It evaluates their objects and object dependencies on isolated in-memory copies with embedded auto-execution disabled. The baseline uses authored viewport subdivision levels with the render enable flags for modifiers. It pins parented evaluation copies to the source world pose before export, including the 28 teeth. It keeps selectable placements separate, preserves signed transforms, and converts Blender world coordinates from `(x, y, z)` to glTF `(x, z, -y)` in metres. No model is rescaled or recentered.

The export report records options, geometry, exclusions, rights evidence, and digests. Each assigned source material gets a fresh PBR material with a recorded name mapping and available unlinked Principled values. This avoids a Blender dependency-graph crash with the legacy material data. Procedural nodes and linked shader effects are omitted. Material triangle groups are checked, while shader appearance parity needs separate review.

Validation reads the GLB binary, checks primitives, material assignments and node mappings, and reimports each GLB into an empty temporary scene. It selects each imported mesh independently and compares world transforms, triangle counts, vertex coverage, and sampled triangle winding. It compares measured head, shoulder, hand, pelvis, knee, and foot offsets at 20 µm per layer and 40 µm for the layer pair. These are format-conversion tolerances. Anatomical completeness and production structure identities remain unverified.

The versioned export folder receives both GLBs, the manifest, the selection mapping, and export and validation reports after both layers pass. Each run also writes diagnostic point projections under its `baseline-*` working directory. They show placement without occlusion or material rendering. If a check fails, inspect `baseline-blender.log` and that run’s `candidate/` reports. Candidates stay there for diagnosis. The pipeline refuses an existing output path, keeps the original untouched, and attempts the other layer on handled failures. Missing embedded-driver warnings during source load can be expected. Keep auto-execution disabled.
