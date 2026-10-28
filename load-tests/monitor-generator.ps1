param(
    [Parameter(Mandatory = $true)][int]$GeneratorPid,
    [Parameter(Mandatory = $true)][string]$OutputPath
)
$ErrorActionPreference = 'Stop'
$previousCpu = $null
$previousTime = $null
$logicalCpus = [Environment]::ProcessorCount
while ($true) {
    $generator = Get-Process -Id $GeneratorPid -ErrorAction SilentlyContinue
    if ($null -eq $generator) { break }
    $observed = [DateTimeOffset]::UtcNow
    $cpuSeconds = $generator.TotalProcessorTime.TotalSeconds
    $processCpu = $null
    if ($null -ne $previousCpu) {
        $elapsed = ($observed - $previousTime).TotalSeconds
        if ($elapsed -gt 0) { $processCpu = 100 * ($cpuSeconds - $previousCpu) / $elapsed / $logicalCpus }
    }
    $hostCpu = Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'"
    $memory = Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory
    $network = Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface | Measure-Object -Property BytesTotalPersec -Sum
    [pscustomobject]@{
        timestamp_utc = $observed.ToString('o')
        generator_pid = $GeneratorPid
        logical_cpus = $logicalCpus
        generator_cpu_percent_of_host = $processCpu
        generator_working_set_bytes = $generator.WorkingSet64
        generator_private_bytes = $generator.PrivateMemorySize64
        host_cpu_percent = $hostCpu.PercentProcessorTime
        host_available_memory_bytes = $memory.AvailableBytes
        host_network_bytes_per_second_all_interfaces = $network.Sum
    } | Export-Csv -LiteralPath $OutputPath -NoTypeInformation -Append -Encoding utf8
    $previousCpu = $cpuSeconds
    $previousTime = $observed
    Start-Sleep -Seconds 5
}
