require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'WatchBridge'
  s.version        = package['version']
  s.summary        = 'PulseMind WatchConnectivity bridge'
  s.description    = package['description']
  s.license        = 'MIT'
  s.author         = 'PulseMind'
  s.homepage       = 'https://github.com/mobigaurav/pulsemind'
  s.platforms      = { :ios => '16.0' }
  s.source         = { :git => 'https://github.com/mobigaurav/pulsemind.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WatchConnectivity'
  s.source_files   = '**/*.{h,m,mm,swift}'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
