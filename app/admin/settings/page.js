import { buyEnabled, screenshotsBlocked } from "@/lib/settings";
import { setBuyEnabled, setScreenshotsBlocked } from "@/app/actions";
import SettingSwitch from "@/components/SettingSwitch";

export default async function AdminSettings() {
  const [blocked, buy] = await Promise.all([screenshotsBlocked(), buyEnabled()]);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Switches for the website and the mobile app.</p>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 560 }}>
        <h3 style={{ marginTop: 0 }}>Screenshots &amp; screen recording</h3>
        <p className="muted">
          Currently <strong>{blocked ? "blocked" : "allowed"}</strong> in the mobile app. The app picks changes up the next time it opens or returns to the foreground.
        </p>
        <SettingSwitch action={setScreenshotsBlocked} name="blocked" value={blocked ? "0" : "1"} label={blocked ? "Allow screenshots" : "Block screenshots"} />
      </div>
      <div className="card" style={{ maxWidth: 560 }}>
        <h3 style={{ marginTop: 0 }}>Prices &amp; Buy Now on the website</h3>
        <p className="muted">
          Currently <strong>{buy ? "on" : "off"}</strong>. {buy
            ? "Customers on the website see prices and the Buy Now button."
            : "Customers on the website see no prices, and Request sets instead of Buy Now."} The mobile app is not affected.
        </p>
        <SettingSwitch action={setBuyEnabled} name="enabled" value={buy ? "0" : "1"} label={buy ? "Turn off" : "Turn on"} />
      </div>
    </>
  );
}
