# GitGauge Icon Generator (Windows / PowerShell)
# Right-click → "Run with PowerShell" OR run from the icons\ folder.
# No additional installs needed — uses built-in System.Drawing.

Add-Type -AssemblyName System.Drawing

function New-GitGaugeIcon {
    param([int]$Size, [string]$OutPath)

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size,
           [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g   = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode    = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.PixelOffsetMode  = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    $cx  = $Size / 2.0
    $cy  = $Size / 2.0
    $pad = $Size * 0.04

    # ── Dark background circle ──────────────────────────────────────
    $bgBrush = New-Object System.Drawing.SolidBrush(
                   [System.Drawing.Color]::FromArgb(255, 13, 17, 23))
    $g.FillEllipse($bgBrush, $pad, $pad, $Size - 2*$pad, $Size - 2*$pad)
    $bgBrush.Dispose()

    # ── Gauge arc setup ─────────────────────────────────────────────
    # GDI+ angles: 0°=East, 90°=South, 135°=SW, 270°=North (all CW)
    # 270° arc: start=135 (lower-left SW), sweepAngle=270, ends at SE (45°).
    # That path goes SW→West→North→East→SE — through the TOP. ✓
    $arcR  = $Size * 0.33
    $lw    = [Math]::Max(1.5, $Size * 0.095)
    $rect  = New-Object System.Drawing.RectangleF(
                 ($cx - $arcR), ($cy - $arcR), ($arcR * 2), ($arcR * 2))

    # Background track (dark gray)
    $trackPen = New-Object System.Drawing.Pen(
                    [System.Drawing.Color]::FromArgb(255, 33, 38, 45), ($lw + 1.5))
    $trackPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $trackPen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawArc($trackPen, $rect, 135, 270)
    $trackPen.Dispose()

    # ── Score fill (3.8 / 5 → 70 % × 270° = 189°) ──────────────────
    # Draw as ~63 segments of 3° each with interpolated colour.
    $totalSweep = 189.0
    $segSize    = 3.0
    $steps      = [int][Math]::Ceiling($totalSweep / $segSize)

    for ($i = 0; $i -lt $steps; $i++) {
        $t       = $i / $steps
        $segStart = 135.0 + $i * $segSize
        $segSweep = [Math]::Min($segSize, $totalSweep - $i * $segSize) + 0.3  # tiny overlap

        # Colour gradient: red → orange-yellow → green
        if ($t -lt 0.35) {
            $u  = $t / 0.35
            $cr = [int](248*(1-$u) + 227*$u)
            $cg = [int](81 *(1-$u) + 179*$u)
            $cb = [int](73 *(1-$u) + 65 *$u)
        } elseif ($t -lt 0.70) {
            $u  = ($t - 0.35) / 0.35
            $cr = [int](227*(1-$u) + 63 *$u)
            $cg = [int](179*(1-$u) + 185*$u)
            $cb = [int](65 *(1-$u) + 80 *$u)
        } else {
            $cr = 63; $cg = 185; $cb = 80
        }

        $segPen = New-Object System.Drawing.Pen(
                      [System.Drawing.Color]::FromArgb(255, $cr, $cg, $cb), $lw)
        $segPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Flat
        $segPen.EndCap   = [System.Drawing.Drawing2D.LineCap]::Flat
        $g.DrawArc($segPen, $rect, $segStart, $segSweep)
        $segPen.Dispose()
    }

    # ── Center dot (blue) ───────────────────────────────────────────
    $dotR     = [Math]::Max(1.5, $Size * 0.075)
    $dotBrush = New-Object System.Drawing.SolidBrush(
                    [System.Drawing.Color]::FromArgb(255, 88, 166, 255))
    $g.FillEllipse($dotBrush, ($cx - $dotR), ($cy - $dotR), ($dotR*2), ($dotR*2))
    $dotBrush.Dispose()

    # ── "GG" label for medium / large icons ─────────────────────────
    if ($Size -ge 48) {
        $fs   = [int]($Size * 0.20)
        $font = New-Object System.Drawing.Font(
                    "Segoe UI", $fs, [System.Drawing.FontStyle]::Bold,
                    [System.Drawing.GraphicsUnit]::Pixel)
        $tb   = New-Object System.Drawing.SolidBrush(
                    [System.Drawing.Color]::FromArgb(180, 88, 166, 255))
        $sf   = New-Object System.Drawing.StringFormat
        $sf.Alignment     = [System.Drawing.StringAlignment]::Center
        $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
        $r    = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
        $g.DrawString("GG", $font, $tb, $r, $sf)
        $font.Dispose(); $tb.Dispose()
    }

    $g.Dispose()
    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "  Saved $OutPath"
}

Write-Host "`nGitGauge Icon Generator"
Write-Host "═══════════════════════"

$dir = $PSScriptRoot   # folder containing this script (icons\)
foreach ($size in 16, 48, 128) {
    New-GitGaugeIcon -Size $size -OutPath (Join-Path $dir "icon$size.png")
}

Write-Host "`nAll icons generated successfully!`n"
