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

## Task 15.2B muscular baseline

Use the same Blender, source and working directory variables as above. The default command, or `--layers surface-skeleton`, still processes only the 15.2A pair. Set a fresh output path to reproduce it for regression checks.

For the muscular pair, pass the validated 15.2A directory as a read-only reference:

```powershell
$atlasReference = 'Clinora-Assets/exports/z-anatomy-1.0/baseline'
$atlasMuscular = 'Clinora-Assets/exports/z-anatomy-1.0/baseline-muscular'
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools/atlas/export_baseline.py -- --input $atlasSource --working $atlasWorking `
  --output $atlasMuscular --layers muscular --reference-baseline $atlasReference `
  *> "$atlasWorking/baseline-muscular-blender.log"
if ($LASTEXITCODE -ne 0) { throw 'Muscular baseline failed. See the run log and candidate reports.' }
```

The run checks the reference manifest and file digests before and after processing. It exports and independently reimports each muscular GLB, then checks source-relative offsets against the reimported surface and skeleton references and between the new layers. Check `validation-report.json` for regional landmarks and offsets from insertion landmarks to available source parent-bone pivots. These are placement checks. A pivot is a technical transform origin and an anatomical attachment still needs separate review.

The mapping keeps object and mesh references specific to the source and identifies each exported node by asset digest, layer, and node index. Cross-layer overlaps retain both placements. See [Atlas asset identity and delivery](../../docs/atlas-asset-pipeline.md#layer-delivery-and-revisions) before choosing a viewer visibility policy. The GLBs are experimental, unoptimized, and internal only.

## Task 15.2C systems baseline

Use the same Blender, source and working directory variables as above. Provide both checksum-verified baseline directories and a fresh output path:

```powershell
$atlasSystems = 'Clinora-Assets/exports/z-anatomy-1.0/baseline-systems'
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools/atlas/export_baseline.py -- --input $atlasSource --working $atlasWorking `
  --output $atlasSystems --layers systems --reference-baseline $atlasReference `
  --reference-muscular $atlasMuscular *> "$atlasWorking/baseline-systems-blender.log"
if ($LASTEXITCODE -ne 0) { throw 'Systems baseline failed. See the run log and candidate reports.' }
```

This mode exports Cardiovascular System, Nervous System, and Visceral Systems separately. Curves with evaluated surfaces become one mesh per source object, keeping its authored bevel, radius, and placement. The report lists spline properties, evaluated bounds, material conversion, and exclusions. Independent reimport checks each derived surface against all oriented source triangles, including small branches and ends. Use the validation report to review the measured region offsets and the working directory for point projections. Source relationships and formal anatomical IDs still need review.

For a regression run, use each 15.2A and 15.2B command above with fresh output paths. Compare the four GLB digests with the protected originals.

## Task 15.3B derived visceral layers

Use Blender 5.3.1 and the unchanged `baseline`, `baseline-muscular`, and `baseline-systems-confirmed` manifests and files. From the repository root, reuse the source and Blender variables above:

```powershell
$visceralRoot = 'Clinora-Assets/exports/z-anatomy-1.0'
$visceralWork = 'Clinora-Assets/working/atlas-15-3b-visceral'
New-Item -ItemType Directory -Force $visceralWork | Out-Null
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools/atlas/derive_visceral.py -- --input $atlasSource --asset-root $visceralRoot `
  --working $visceralWork --output "$visceralRoot/derived-visceral"
if ($LASTEXITCODE -ne 0) { throw 'Visceral derivation failed' }
```

The [allowlist](visceral-allowlist.json) pins the 15.2C manifest and identifies exact technical source object names within its visceral mapping. The command verifies the original Blender digest and all three input manifests before and after work. It copies reviewed flat GLB roots and only their reachable meshes, materials and packed accessor bytes. Repacking writes fresh buffer offsets and zero alignment padding. It validates the new GLBs and maps them back to the original source and parent GLB revision. Each placed mesh remains individually selectable.

Output installs into a new directory only after Blender round-trip and regional alignment pass. The candidate and point projections remain under the working run folder if validation stops. The selected set and exclusions are summarised in the [inspection record](../../docs/atlas-inspection.md#task-153b-visceral-separation). Generated GLBs and reports stay private and ignored.

## Cardiovascular internal candidates

The approved internal feasibility split uses `heart.glb` for Heart and named coronary candidates, and `vascular-network.glb` for the other approved vascular candidates. The latter keeps independently selectable nodes and records `Arteries` and `Veins` memberships in its asset manifest. Membership comes only from the revision-pinned inspection CSV; the 9 dedicated reproductive placements, 25 unresolved placements, and both unresolved aggregate curves stay outside the candidate exports.

Use Blender 5.3.1 with embedded auto-execution disabled. This pipeline reads the original model and the reviewed CSV, then reuses `export_baseline.py` evaluation and `validate_baseline.py` round-trip checks. It does not modify an existing baseline or integrate either asset into the viewer.

```powershell
$atlasBlender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$atlasSource = 'Clinora-Assets\originals\Z-Anatomy\Z-Anatomy.blend'
$atlasInspection = 'Clinora-Assets\working\atlas-cardiovascular-inspection'
$atlasWorking = 'Clinora-Assets\working'
$atlasCardioRun = [guid]::NewGuid().ToString('N')
$atlasCardioOutput = Join-Path 'Clinora-Assets\exports' `
  ("z-anatomy-1.0-cardiovascular-candidate-" + $atlasCardioRun)
$atlasCardioLog = Join-Path $atlasWorking ("cardiovascular-export-" + $atlasCardioRun + ".log")
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools\atlas\derive_cardiovascular.py -- --input $atlasSource `
  --inspection $atlasInspection --working $atlasWorking --output $atlasCardioOutput `
  *> $atlasCardioLog
$atlasExit = $LASTEXITCODE
if ($atlasExit -ne 0) { throw "Cardiovascular candidate export failed (Blender exit $atlasExit). See the run log." }
```

The generated GUID gives every export and log a fresh path; the exporter refuses an existing output directory. Do not reuse the accepted `z-anatomy-1.0-cardiovascular-candidate-final` path. The script requires the source and inspection CSV hashes pinned by `cardiovascular-allowlist.json`, checks the approved class and group counts, validates each GLB's node selection, source-world vertex positions, transforms, winding, triangle counts, and region landmarks, then renders front, oblique, heart, and pelvis views for visual review. Diagnostics and review images stay under a new `atlas-cardiovascular-*` working directory. Existing baselines are never replaced. This is technical candidate evidence only: cardiovascular branch identity, clinical completeness, production use, viewer integration, and public redistribution remain unapproved.

After exporting, validate the accepted candidate against the checksum-pinned parent GLB and the actual viewer layer revisions without rendering or exporting:

```powershell
$atlasCardioValidation = Join-Path $atlasWorking `
  ("cardiovascular-parent-validation-" + $atlasCardioRun + ".json")
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools\atlas\validate_cardiovascular_parent.py -- --input $atlasSource `
  --inspection $atlasInspection --asset-root 'Clinora-Assets\exports\z-anatomy-1.0' `
  --candidate $atlasCardioOutput --output $atlasCardioValidation
if ($LASTEXITCODE -ne 0) { throw 'Cardiovascular parent and alignment validation failed' }
```

This read-only validator checks source and manifest provenance, all mapped candidate placements, direct GLB mesh attributes, vertex positions, normals, indices and winding, materials, world transforms, shared-mesh ownership, group mapping, and sampled source-relative offsets to Skeletal, Muscular, Respiratory, Digestive, and Urinary assets. The report path must be new. It distinguishes geometry equivalence from whole-file binary equality and records the landmark coverage that remains unverified.

For the extended visual review, use a fresh working directory and preserve the accepted candidate directory:

```powershell
$atlasCardioReview = Join-Path $atlasWorking `
  ("cardiovascular-task-15-3b-visual-review-" + $atlasCardioRun)
& $atlasBlender --background --factory-startup --disable-autoexec --python-exit-code 1 `
  --python tools\atlas\review_cardiovascular.py -- --input $atlasSource `
  --inspection $atlasInspection --candidate $atlasCardioOutput --output $atlasCardioReview
if ($LASTEXITCODE -ne 0) { throw 'Cardiovascular visual review failed' }
& tools\atlas\compose_cardiovascular_contact_sheets.ps1 -ReviewDirectory $atlasCardioReview
```

The review verifies manifest checksums and source-reference ownership, imports both GLBs, and tests all seven Heart/Arteries/Veins visibility combinations. It renders the required views, regions, and multi-layer scenarios with in-memory diagnostic materials. Full-body and regional source-before images include both unresolved aggregate curves (598 splines), while their bounds are excluded from regional framing so each before/after pair shares its camera. The before/after and multi-layer reference panels use evaluated source `.blend` geometry, not the parent GLBs; they must not be described as parent-GLB alignment checks. The output directory must be new so existing review evidence is not overwritten.
