import { useEffect, useState } from "react";
import { api } from "./services/kaviApi";
import { useKaviVoice } from "./hooks/useKaviVoice";

export default function KaviTest() {
    const [language, setLanguage] = useState("en");
    const [mode, setMode] = useState("assistant");
    const [health, setHealth] = useState("checking...");
    const k = useKaviVoice(language, mode);
    const idle = k.state === "idle";

    useEffect(() => {
        api.health()
            .then((h) => setHealth(h.database_connected ? "Backend and database connected" : "Backend up, database disconnected"))
            .catch((e) => setHealth(e.message));
    }, []);

    return (
        <div style={{ padding: 24, maxWidth: 640 }}>
            <p>{health}</p>
            <select value={language} disabled={!idle} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="mr">Marathi</option>
            </select>{" "}
            <select value={mode} disabled={!idle} onChange={(e) => setMode(e.target.value)}>
                <option value="assistant">Assistant Mode</option>
                <option value="meeting">Meeting Mode</option>
            </select>{" "}
            <button onClick={idle ? k.start : k.stop} disabled={k.state === "starting" || k.state === "saving"}>
                {idle ? "Start" : "End"}
            </button>
            <p>State: {k.state}</p>
            {k.error && <p style={{ color: "tomato" }}>{k.error}</p>}
            {k.lines.map((l, i) => <p key={i}><b>{l.speaker}:</b> {l.text}</p>)}
            <p style={{ opacity: 0.6 }}>{k.interim}</p>
            {k.notes && <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(k.notes, null, 2)}</pre>}
        </div>
    );
}