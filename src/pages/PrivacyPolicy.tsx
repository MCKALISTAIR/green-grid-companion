import { useNavigate } from '@/lib/router-compat';
import {
  ArrowLeft,
  Shield,
  Lock,
  Server,
  UserCheck,
  Download,
  Trash2,
  Database,
  Eye,
  Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrivacyPolicy() {
  const navigate = useNavigate();

  return (
    <div className="page-shell page-shell--fit">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50 px-4 pb-4 pt-[calc(max(env(safe-area-inset-top),59px)+1rem)]">
        <div className="flex items-center gap-2 max-w-2xl mx-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="-ml-2"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </Button>
          <h1 className="text-xl font-semibold">Privacy Policy</h1>
        </div>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-6 lg:pb-6 animate-page-enter">
        <div className="space-y-2">
          <p className="text-muted-foreground">Last updated: 24 December 2026</p>
          <p>
            Hello! I'm Alistair McKay. Apps should be honest and respectful of your data. As a
            hobbyist developer, I built GridSense to help you track energy intensity, not to track
            you.
          </p>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Smartphone className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">The iPhone app and the website</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              The GridSense iPhone app has no accounts. There is no sign-in, no Octopus Energy
              linking, and no account to delete. Places, reminders and alerts stay on your phone.
            </p>
            <p>
              The GridSense website still offers optional accounts. You can use the website without
              signing in. You can also sign in with Google or Apple, and you can link Octopus
              Energy. Those website features are described below.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Shield className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Data We Collect</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              <span className="font-semibold text-foreground">iPhone app:</span> GridSense does not
              ask you to create an account. The app keeps your chosen area, saved places, reminders
              and alert settings on your phone. If you type a postcode, only the first part is kept
              on the phone.
            </p>
            <p>
              <span className="font-semibold text-foreground">Website:</span> If you choose to sign
              in and link integrations, we store:
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>Account data:</strong> Your email address and authentication provider
                (Google or Apple).
              </li>
              <li>
                <strong>Octopus Energy data:</strong> Your account number, API key, meter details,
                consumption history, and calculated carbon footprint: only if you voluntarily link
                your account.
              </li>
              <li>
                <strong>Preferences:</strong> Saved locations, household profile, and notification
                settings.
              </li>
            </ul>
            <p>
              If you use the website without signing in, your preferences are stored locally on your
              device. If you connect Octopus Energy on the website without signing in, an anonymous
              account is created so your (encrypted) API key and meter data can be stored on our
              servers; signing in later attaches that data to your account.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Lock className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">How We Protect Your Data</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>Your data is protected by industry-standard security measures:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                All data is encrypted in transit (HTTPS/TLS), and our database provider encrypts
                stored data at rest.
              </li>
              <li>
                On the website, your Octopus Energy API key is sent once over HTTPS and is not
                stored on your device. On our servers it is additionally encrypted (AES-256-GCM)
                with a key that only our server-side functions hold, and it is decrypted only to
                call the Octopus API on your behalf. The website can only see whether a key is saved
                and its last four characters.
              </li>
              <li>
                This is not end-to-end encryption: our server-side functions can decrypt your API
                key in order to fetch your meter data.
              </li>
              <li>Row-level security ensures you can only access your own website data.</li>
              <li>
                Website authentication is handled via Google and Apple OAuth: we never see or store
                your passwords.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Eye className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Your Location Data</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              <span className="font-semibold text-foreground">iPhone app:</span> Use my location is
              optional. If you tap it, GridSense looks at roughly where you are, once, to pick your
              grid region. Your coordinates are rounded to about 1 km on the phone, then sent to our
              server so it can find the nearest postcode area. Your position isn&apos;t kept. You
              can enter a postcode instead. The chosen region, and the first part of the postcode,
              stay on your phone so the app can show that area again.
            </p>
            <p>
              <span className="font-semibold text-foreground">Website:</span> GridSense uses your
              location to identify your local energy region (e.g., &quot;South Wales&quot;) and to
              fetch your local weather.
            </p>
            <p>
              <span className="font-semibold text-foreground">Rounded on your device:</span> Your
              coordinates are rounded to about 1 km on your device before they are sent anywhere.
              The rounded coordinates go to <code>postcodes.io</code> (or OpenStreetMap&apos;s
              Nominatim, if postcodes.io can&apos;t place you) to find your postcode outcode (e.g.,
              &quot;CF10&quot;). They also go to Open-Meteo for your local weather, either from the
              website or through our server. Only the outcode is sent to NESO&apos;s Carbon
              Intensity API.
            </p>
            <p>
              <span className="font-semibold text-foreground">Postcodes you enter:</span> When you
              type a postcode, we send it to{' '}
              <a
                href="https://postcodes.io"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                postcodes.io
              </a>
              , a free UK postcode service, to check it&apos;s real and find your region. We keep
              only the first part (for example &quot;EX4&quot;) on your device. We never store your
              full postcode.
            </p>
            <p>
              <span className="font-semibold text-foreground">No Tracking:</span> We do not save a
              history of where you have been. Your selected region is stored locally on your device
              so you don't have to select it every time you open GridSense. If you sign in on the
              website, your saved and recent places also sync to your account. If you turn on
              website alerts, we store your postcode outcode to send them. The iPhone app schedules
              Clean power alerts on the phone, so we do not store a postcode to send those.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Server className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Third-Party Services</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>GridSense uses the following services to function:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>NESO (National Energy System Operator):</strong> To fetch carbon intensity
                data for your region.
              </li>
              <li>
                <strong>Elexon BMRS:</strong> Live generation mix, grid demand and frequency, and a
                backup intensity estimate if NESO is unavailable. This is public grid data, not your
                personal data.
              </li>
              <li>
                <strong>Open-Meteo:</strong> Local weather for the website scene and weather widget,
                using coordinates rounded to about 1 km.
              </li>
              <li>
                <strong>Octopus Energy API:</strong> On the website, to fetch your smart meter
                consumption data (only if you voluntarily link your account). The iPhone app does
                not use this.
              </li>
              <li>
                <strong>Postcodes.io:</strong> looks up your region from your location or from a
                postcode you enter. On the iPhone app, that lookup goes through our server.
              </li>
              <li>
                <strong>OpenStreetMap Nominatim:</strong> Place search on the website, and a
                fallback if postcodes.io cannot place your rounded location.
              </li>
              <li>
                <strong>Supabase:</strong> Hosts website accounts, sign-in sessions, saved
                preferences, optional alerts, and encrypted Octopus Energy keys and meter data.
              </li>
              <li>
                <strong>Sentry:</strong> Crash reports from the website, so we can fix bugs. Reports
                include what went wrong and the device type, not your name. Locations, postcodes and
                sign-in tokens are removed first. Speed measurements and masked session replays run
                only if you accept the privacy choice.
              </li>
              <li>
                <strong>Google & Apple OAuth:</strong> For website sign-in. We receive only your
                email and name.
              </li>
            </ul>
            <p>
              We do not sell, share, or transfer your data to any third parties for marketing or
              advertising purposes.
            </p>
          </CardContent>
        </Card>

        <div className="space-y-1">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-primary" />
            Your Rights (UK GDPR)
          </h2>
          <p className="text-sm text-muted-foreground">
            Under the UK General Data Protection Regulation (UK GDPR) and the Data Protection Act
            2018, you have the following rights regarding your personal data:
          </p>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Database className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Right of Access (Article 15)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              You have the right to know what personal data we hold about you. The iPhone app has no
              account, so there is no account page to open. Settings on the phone stay on that
              phone.
            </p>
            <p>
              On the website, you can view your account information at any time in{' '}
              <strong>Settings → Account</strong>.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Download className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Right to Data Portability (Article 20)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              You have the right to receive your personal data in a structured, commonly used, and
              machine-readable format.
            </p>
            <p>
              On the website, use the <strong>&quot;Download My Data&quot;</strong> button in{' '}
              <strong>Settings → Account</strong> to export your data as a JSON file. This includes
              your account details, energy consumption history, carbon footprint records, and
              preferences.
            </p>
            <p>
              The iPhone app has no account to export. The places and settings it keeps stay on your
              phone.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Trash2 className="w-5 h-5 text-destructive" />
            <CardTitle className="text-base">Right to Erasure (Article 17)</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              You have the right to have your personal data permanently deleted. The iPhone app has
              no account to delete. Deleting the app removes the places, reminders and settings
              stored on that phone.
            </p>
            <p>
              On the website, use the <strong>&quot;Delete Account&quot;</strong> button in{' '}
              <strong>Settings → Account</strong> to permanently remove:
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>Your authentication account and email</li>
              <li>Octopus Energy credentials, meter data, and consumption history</li>
              <li>Carbon footprint calculations</li>
              <li>All saved preferences and locations</li>
            </ul>
            <p className="font-medium text-foreground">
              Website account deletion is irreversible. We recommend downloading your data first.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
            <Shield className="w-5 h-5 text-primary" />
            <CardTitle className="text-base">Data Retention</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              iPhone app settings stay on your phone until you delete the app. We do not keep an
              account for the iPhone app.
            </p>
            <p>
              On the website, we retain your data only for as long as your account is active. When
              you delete your account, all associated data is permanently removed from our servers
              immediately.
            </p>
            <p>
              If you use the website without signing in, locally stored data can be cleared by
              clearing browser data. Octopus data held for an anonymous website account can be
              removed at any time by disconnecting Octopus Energy in Settings.
            </p>
          </CardContent>
        </Card>

        <div className="text-sm text-muted-foreground pt-4 space-y-2">
          <p>
            <strong>Legal Basis for Processing:</strong> We process website account and Octopus data
            based on your explicit consent (when you sign in and link integrations) and legitimate
            interest (providing GridSense's core functionality). The iPhone app uses your optional
            location only when you tap Use my location, to pick your grid region.
          </p>
          <p>
            If you have any questions about this policy, your data, or wish to exercise your rights,
            please email{' '}
            <a href="mailto:support@getgridsense.com" className="underline">
              support@getgridsense.com
            </a>
            .
          </p>
          <p>
            If you are unhappy with how we have handled your personal data, you can complain to the
            UK Information Commissioner&apos;s Office (ICO) at{' '}
            <a
              href="https://ico.org.uk/make-a-complaint/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              ico.org.uk
            </a>
            . We would appreciate the chance to put things right first.
          </p>
        </div>
      </div>
    </div>
  );
}
