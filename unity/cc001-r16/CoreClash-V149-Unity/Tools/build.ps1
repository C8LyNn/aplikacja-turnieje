param(
    [ValidateSet('Windows','WebGL','Android')][string]$Target='Windows',
    [string]$Unity='C:/Program Files/Unity/Hub/Editor/6000.4.0f1/Editor/Unity.exe'
)
$ErrorActionPreference='Stop'
$ccProject=(Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if(-not (Test-Path -LiteralPath $Unity)){throw "Unity editor not found: $Unity"}
$ccLogDirectory=Join-Path $ccProject 'Logs'
New-Item -ItemType Directory -Path $ccLogDirectory -Force | Out-Null
$ccLog=Join-Path $ccLogDirectory ($Target.ToLowerInvariant()+'-build.log')
$ccPlatform=if($Target -eq 'Windows'){'StandaloneWindows64'}else{$Target}
$ccArguments='-batchmode -nographics -quit -buildTarget '+$ccPlatform+' -projectPath "'+$ccProject+'" -executeMethod CoreClash.Editor.BuildTools.Build'+$Target+' -logFile "'+$ccLog+'"'
$ccBuildProcess=Start-Process -FilePath $Unity -ArgumentList $ccArguments -WorkingDirectory $ccProject -PassThru -Wait -WindowStyle Hidden
if($ccBuildProcess.ExitCode -ne 0){throw "Unity build failed ($($ccBuildProcess.ExitCode)). See $ccLog"}
# Which version is this build? One line beside the built game (BuildStamp.cs reads it; the
# multiplayer panel shows it): the day and the short name of the commit, with "+" when the
# project's own files were changed after that commit. Without git there is no line.
if($Target -eq 'Windows'){
    $ccStreaming=Join-Path $ccProject 'Builds/Windows/CoreClash_Data/StreamingAssets'
    $ccStamp=Join-Path $ccStreaming 'build.txt'
    try{
        $ccCommit=(& git -C $ccProject rev-parse --short=8 HEAD 2>$null)
        $ccDay=(& git -C $ccProject show -s --format=%cs HEAD 2>$null)
        if($LASTEXITCODE -eq 0 -and $ccCommit -and $ccDay){
            $ccChanged=@(& git -C $ccProject status --porcelain -- Assets Packages ProjectSettings 2>$null).Count -gt 0
            New-Item -ItemType Directory -Path $ccStreaming -Force | Out-Null
            [System.IO.File]::WriteAllText($ccStamp,"$ccDay $ccCommit$(if($ccChanged){'+'})")
            Write-Output "Build stamp: $ccDay $ccCommit$(if($ccChanged){'+'})"
        } elseif(Test-Path -LiteralPath $ccStamp){ Remove-Item -LiteralPath $ccStamp -Force }
    } catch { Write-Output "Build stamp not written: $($_.Exception.Message)" }
}
Write-Output "Built $Target. Log: $ccLog"
