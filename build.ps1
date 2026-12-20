# Krushnakant Profile - build script
# Inlines src/*.css and src/*.js into src/template.xml and writes KK-Profile-Blogger.xml,
# then checks that the result is well-formed XML.
#
# Usage (from any folder):  powershell -ExecutionPolicy Bypass -File Customized\build.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $root 'src'
$out  = Join-Path $root 'KK-Profile-Blogger.xml'

function Read-Text([string]$path, [switch]$Inline) {
    if (-not (Test-Path $path)) { throw "Missing file: $path" }
    $t = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
    if ($Inline -and $t.Contains(']]>')) { throw "$path contains ']]>' which would break the CDATA block" }
    return $t
}

$template = Read-Text (Join-Path $src 'template.xml')
$parts = [ordered]@{
    '/*@@SKIN@@*/'      = (Read-Text (Join-Path $src 'skin.css') -Inline) + "`n" + (Read-Text (Join-Path $src 'blogger-overrides.css') -Inline) + "`n" + (Read-Text (Join-Path $src 'light-mode.css') -Inline)
    '/*@@MODERNIZR@@*/' = Read-Text (Join-Path $src 'vendor\modernizr.custom.js') -Inline
    '/*@@SHUFFLE@@*/'   = Read-Text (Join-Path $src 'vendor\jquery.shuffle.min.js') -Inline
    '/*@@THEME_JS@@*/'  = Read-Text (Join-Path $src 'theme.js') -Inline
    '/*@@FEED_JS@@*/'   = Read-Text (Join-Path $src 'portfolio-feed.js') -Inline
}

foreach ($key in $parts.Keys) {
    if (-not $template.Contains($key)) { throw "Placeholder $key not found in template.xml" }
    $template = $template.Replace($key, $parts[$key])
}

# Drop the "this is the SOURCE template" note from the output
$template = [regex]::Replace($template, '(?s)\s*This is the SOURCE template:.*?\(the file you upload to Blogger\)\.', '')

[System.IO.File]::WriteAllText($out, $template, (New-Object System.Text.UTF8Encoding($false)))

# Well-formedness check
try {
    $settings = New-Object System.Xml.XmlReaderSettings
    $settings.DtdProcessing = [System.Xml.DtdProcessing]::Ignore
    $reader = [System.Xml.XmlReader]::Create($out, $settings)
    while ($reader.Read()) { }
    $reader.Close()
    $kb = [math]::Round((Get-Item $out).Length / 1KB)
    Write-Host "OK  KK-Profile-Blogger.xml written ($kb KB) and is well-formed XML."
} catch {
    if ($reader) { $reader.Close() }
    Write-Host "XML ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
