import { ChevronLeft } from "lucide-react";
import { useSettings } from "../settings-context";
import { Segmented } from "../Segmented";
import { AgencyHeader } from "./ui";
import { useWide } from "./useWide";

// Каркас кабинета агентства и модерации: телефон — шапка и вкладки, компьютер — меню слева.
// tabs: [{ value, label, icon, count }]; bare — экран рисует себя целиком (редактор тура).
export function Shell({ title, sub, badge, right, onBack, label, tabs, tab, onTab, bare, className = "", children }) {
  const { t } = useSettings();
  const wide = useWide();
  // children всегда на одном месте дерева: окно сузили — введённое в форму не пропадает
  return (
    <div className={`ag-app ag-wide ${wide ? "ag-shell" : ""}`}>
      {!wide && !bare && <AgencyHeader title={title} sub={sub} right={right} onBack={onBack} />}
      {wide && (
        <div className="ag-rail">
          <div className="ag-rail-who">
            {onBack && <button className="icon-btn" onClick={onBack} aria-label={t("common.back")}><ChevronLeft size={20} /></button>}
            <span className="ag-rail-name"><b>{title}</b>{badge}</span>
          </div>
          <nav aria-label={label}>
            {tabs.map(({ value, label: text, icon: Icon, count }) => (
              <button key={value} type="button" className="ag-rail-item" aria-current={value === tab ? "page" : undefined} title={text} onClick={() => onTab(value)}>
                <Icon size={20} aria-hidden="true" /> <span className="ag-rail-label">{text}</span>
                {count > 0 && <span className="bk-badge">{count}</span>}
              </button>
            ))}
          </nav>
          <div className="ag-rail-foot"><span className="ag-rail-label">{sub}</span>{right}</div>
        </div>
      )}
      {!wide && !bare && (
        <div className="ag-tabs">
          <Segmented
            label={label}
            value={tab}
            onChange={onTab}
            options={tabs.map(({ value, label: text, count }) => ({ value, label: count ? `${text} · ${count}` : text }))}
          />
        </div>
      )}
      <main className={`ag-main ${bare ? "" : "ag-body"} ${className}`}>
        {wide && !bare && <h1 className="ag-title">{tabs.find((x) => x.value === tab)?.label}</h1>}
        {children}
      </main>
    </div>
  );
}
