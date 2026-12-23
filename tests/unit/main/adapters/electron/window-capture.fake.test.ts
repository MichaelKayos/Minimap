/** Der Ersatz des Ports `WindowCapture` besteht dieselbe Konformität wie der Adapter (agenten-zugriff/09). */
import { fakeWindowCapture } from '@tests/fakes/window-capture'
import { windowCaptureConformance } from './window-capture-conformance'

windowCaptureConformance('Ersatz', (windows) => fakeWindowCapture(windows).capture)
