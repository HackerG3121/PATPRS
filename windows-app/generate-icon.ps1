# © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS
# Generates a crisp multi-resolution Windows .ico file with the PATPRS shield-pulse logo
param(
  [string]$OutPath = (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'patprs.ico')
)

Add-Type -AssemblyName System.Drawing

function New-LogoBitmap([int]$Size) {
  $bmp = New-Object System.Drawing.Bitmap $Size, $Size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  $s = [float]$Size / 108.0

  # Rounded square background
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $r = 24.0 * $s
  $d = $r * 2.0
  $x = 4.0 * $s; $y = 4.0 * $s; $w = 100.0 * $s; $h = 100.0 * $s
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()

  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF 0, 0),
    (New-Object System.Drawing.PointF $Size, $Size),
    [System.Drawing.Color]::FromArgb(255, 15, 23, 42),
    [System.Drawing.Color]::FromArgb(255, 9, 13, 20)
  )
  $g.FillPath($bgBrush, $path)

  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 6, 182, 212), [Math]::Max(1.0, 4.0 * $s))
  $g.DrawPath($borderPen, $path)

  # Shield
  $shield = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF (54 * $s), (22 * $s)),
    (New-Object System.Drawing.PointF (79 * $s), (34 * $s)),
    (New-Object System.Drawing.PointF (79 * $s), (57 * $s)),
    (New-Object System.Drawing.PointF (54 * $s), (86 * $s)),
    (New-Object System.Drawing.PointF (29 * $s), (57 * $s)),
    (New-Object System.Drawing.PointF (29 * $s), (34 * $s))
  )
  $shield.AddPolygon($pts)
  $shieldFill = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 34, 41))
  $shieldPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 16, 185, 129), [Math]::Max(1.0, 4.2 * $s))
  $shieldPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.FillPath($shieldFill, $shield)
  $g.DrawPath($shieldPen, $shield)

  # Pulse line
  $pulsePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 34, 211, 238), [Math]::Max(1.2, 5.2 * $s))
  $pulsePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pulsePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pulsePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $pulsePts = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF (33 * $s), (56 * $s)),
    (New-Object System.Drawing.PointF (44 * $s), (56 * $s)),
    (New-Object System.Drawing.PointF (50 * $s), (40 * $s)),
    (New-Object System.Drawing.PointF (58 * $s), (68 * $s)),
    (New-Object System.Drawing.PointF (64 * $s), (51 * $s)),
    (New-Object System.Drawing.PointF (75 * $s), (51 * $s))
  )
  $g.DrawLines($pulsePen, $pulsePts)

  # Endpoint dot
  $dotBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 52, 211, 153))
  $dr = 3.8 * $s
  $g.FillEllipse($dotBrush, (75 * $s) - $dr, (51 * $s) - $dr, $dr * 2, $dr * 2)

  $g.Dispose()
  return $bmp
}

$sizes = @(16, 32, 48, 64, 256)
$pngBytes = @()
foreach ($sz in $sizes) {
  $bmp = New-LogoBitmap -Size $sz
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngBytes += ,$ms.ToArray()
  $ms.Dispose()
  $bmp.Dispose()
}

$fs = [System.IO.File]::Create($OutPath)
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0)             # reserved
$bw.Write([uint16]1)             # icon type
$bw.Write([uint16]$sizes.Count)  # image count

$offset = 6 + (16 * $sizes.Count)
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $sz = $sizes[$i]
  $data = $pngBytes[$i]
  $bw.Write([byte]($(if ($sz -eq 256) { 0 } else { $sz })))
  $bw.Write([byte]($(if ($sz -eq 256) { 0 } else { $sz })))
  $bw.Write([byte]0)
  $bw.Write([byte]0)
  $bw.Write([uint16]1)
  $bw.Write([uint16]32)
  $bw.Write([uint32]$data.Length)
  $bw.Write([uint32]$offset)
  $offset += $data.Length
}
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $bw.Write([byte[]]$pngBytes[$i])
}
$bw.Flush()
$bw.Close()
$fs.Close()
Write-Output "Generated icon: $OutPath ($((Get-Item $OutPath).Length) bytes)"
