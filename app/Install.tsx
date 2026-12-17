import { useState, useEffect } from "react";
import {
  ArrowDownToLine,
  ChevronRight,
  EllipsisVertical,
  Share,
  SquarePlus,
  X,
} from "lucide-react";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
export function useInstall() {
  const [available, setAvailable] = useState(false);
  const [compact, setCompact] = useState(false);
  const [prompt, save] = useState<InstallPrompt>();
  const [ios, select] = useState(false);
  const [open, toggle] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)");
    const apple =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    select(apple);
    setAvailable(
      !standalone.matches &&
        !(navigator as Navigator & { standalone?: boolean }).standalone,
    );
    setCompact(localStorage.getItem("installCompact") === "1");
    const ready = (e: Event) => {
      e.preventDefault();
      save(e as InstallPrompt);
    };
    const installed = () => {
      setAvailable(false);
      toggle(false);
      save(undefined);
    };
    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", installed);
    standalone.addEventListener("change", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", installed);
      standalone.removeEventListener("change", installed);
    };
  }, []);
  async function install() {
    if (!prompt) return;
    save(undefined);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") toggle(false);
    } catch {
      /* As instruções manuais continuam disponíveis. */
    }
  }
  const show = () => toggle(true);
  return {
    close: () => toggle(false),
    banner: available && !compact && (
      <div className="installStrip">
        <button data-metric="install" onClick={show} aria-haspopup="dialog">
          <img src="/192.png?v=5" alt="" width="40" height="40" />
          <span>
            Instalar a MOVVA<span>Abra direto pela tela inicial</span>
          </span>
          <ChevronRight />
        </button>
        <button
          aria-label="Ocultar sugestão de instalação"
          onClick={() => {
            setCompact(true);
            localStorage.setItem("installCompact", "1");
          }}
        >
          <X />
        </button>
      </div>
    ),
    link: available && (
      <button className="installLink" aria-haspopup="dialog" data-metric="install" onClick={show}>
        <ArrowDownToLine /> Instalar a MOVVA
      </button>
    ),
    guide: available && open && (
      <div className="installGuide">
        <img src="/192.png?v=5" width="56" height="56" alt="" />
        <h2>Instalar a MOVVA</h2>
        <p>Tenha o Radar a um toque na tela inicial do celular.</p>
        {prompt && (
          <button className="cta" onClick={install}>
            Instalar agora <ArrowDownToLine />
          </button>
        )}
        <div className="platforms">
          <button aria-pressed={!ios} onClick={() => select(false)}>
            Android
          </button>
          <button aria-pressed={ios} onClick={() => select(true)}>
            iPhone
          </button>
        </div>
        {ios ? (
          <ol>
            <li>
              Abra a MOVVA no <b>Safari</b>.
            </li>
            <li>
              Toque em <Share /> <b>Compartilhar</b>. Se precisar, abra o menu
              de três pontos.
            </li>
            <li>
              Escolha <SquarePlus /> <b>Adicionar à Tela de Início</b>. Ative{" "}
              <b>Abrir como App da Web</b> se aparecer e toque em{" "}
              <b>Adicionar</b>.
            </li>
          </ol>
        ) : (
          <ol>
            <li>
              Abra a MOVVA no <b>Chrome</b>.
            </li>
            <li>
              Toque nos três pontos <EllipsisVertical /> ao lado da barra de
              endereço.
            </li>
            <li>
              Escolha <b>Instalar e criar atalho</b> ou{" "}
              <b>Adicionar à tela inicial</b> e confirme em <b>Instalar</b>.
            </li>
          </ol>
        )}
      </div>
    ),
  };
}
