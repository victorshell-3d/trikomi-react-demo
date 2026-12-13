import React, { useState, useRef, useEffect } from 'react';
import { observer } from 'mobx-react-lite';
import {
  GARMENT_SIZES,
  type GarmentSize,
  useConfigStore,
} from '../store/ConfiguratorStore';
import {
  GARMENT_CATALOG,
  getWearById,
  type DesignPattern,
  type WearDefinition,
} from '../catalog/garmentCatalog';
import { useViewerPlugins } from '../hooks/useViewerPlugins';

type ActivePanel =
  | 'wear'
  | 'pattern'
  | 'color'
  | 'texture'
  | 'logo'
  | 'text'
  | 'roster'
  | 'finishing'
  | null;

const COLOR_PALETTE = [
  '#ffffff', '#0f172a', '#dc2626', '#ea580c', '#eab308',
  '#16a34a', '#0284c7', '#4f46e5', '#9333ea', '#db2777',
];

export const MobileConfigDock: React.FC = observer(() => {
  const configStore = useConfigStore();
  const { sportswearPlugin } = useViewerPlugins();
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [newTextStr, setNewTextStr] = useState('');
  const [selectedFont, setSelectedFont] = useState('Impact');
  const [selectedTextColor, setSelectedTextColor] = useState('#ffffff');

  const [rosterName, setRosterName] = useState('');
  const [rosterNumber, setRosterNumber] = useState('');
  const [rosterSize, setRosterSize] = useState<GarmentSize>('L');

  // Dismiss on tap outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      if (
        popupRef.current &&
        !popupRef.current.contains(target) &&
        !target.closest('.mobile-dock-btn')
      ) {
        setActivePanel(null);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('touchstart', handleOutsideClick);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('touchstart', handleOutsideClick);
    };
  }, []);

  const togglePanel = (panel: ActivePanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  const handleSelectWear = (wear: WearDefinition) => {
    const firstPattern = wear.patterns[0];
    configStore.setSelectedWear(wear.id, firstPattern.id);
    sportswearPlugin?.loadModel({
      name: wear.name,
      url: wear.url,
      svg: firstPattern.svg,
      mat: wear.mat,
    });
  };

  const handleSelectPattern = (pattern: DesignPattern) => {
    configStore.setSelectedPattern(pattern.id);
    sportswearPlugin?.setPattern(pattern.svg);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sportswearPlugin) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const targetX = sportswearPlugin.centerUV ? sportswearPlugin.centerUV.x * 2048 - 140 : 850;
      const targetY = sportswearPlugin.centerUV ? sportswearPlugin.centerUV.y * 2048 - 140 : 850;
      const newId = `logo-${Date.now()}`;
      sportswearPlugin.addLogo({
        id: newId,
        src: event.target?.result as string,
        x: targetX,
        y: targetY,
        width: 280,
        height: 280,
        rotation: 0,
      });
      sportswearPlugin.selectedLogoId = newId;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddText = () => {
    if (!newTextStr.trim() || !sportswearPlugin) return;
    const targetX = sportswearPlugin.centerUV ? sportswearPlugin.centerUV.x * 2048 - 150 : 850;
    const targetY = sportswearPlugin.centerUV ? sportswearPlugin.centerUV.y * 2048 - 60 : 850;
    const newId = `text-${Date.now()}`;
    sportswearPlugin.addText({
      id: newId,
      text: newTextStr.trim(),
      fontFamily: selectedFont,
      color: selectedTextColor,
      x: targetX,
      y: targetY,
      width: 280,
      height: 120,
      rotation: 0,
    });
    sportswearPlugin.selectedLogoId = newId;
    setNewTextStr('');
  };

  const handleTextColorSelect = (hex: string) => {
    setSelectedTextColor(hex);
    if (sportswearPlugin?.selectedTextId) {
      sportswearPlugin.updateText(sportswearPlugin.selectedTextId, { color: hex });
    }
  };

  const handleAddRosterPlayer = () => {
    if (!rosterName.trim() && !rosterNumber.trim()) return;
    const entry = configStore.addRosterPlayer(rosterName, rosterNumber, rosterSize);
    sportswearPlugin?.applyRosterPlayer(entry.name, entry.number);
    setRosterName('');
    setRosterNumber('');
  };

  const currentWear = getWearById(configStore.selectedWearId);
  const parts = sportswearPlugin?.parts ?? [];
  const activePartId = sportswearPlugin?.activePartId ?? '';
  const activePart = parts.find((p) => p.id === activePartId) || parts[0];
  const logos = sportswearPlugin?.logos ?? [];
  const texts = sportswearPlugin?.texts ?? [];
  const selectedLogoId = sportswearPlugin?.selectedLogoId ?? null;
  const fabricType = sportswearPlugin?.fabricType ?? 'mesh';
  const logoCount = logos.filter((l) => !l.isText).length;
  const textCount = texts.length;
  const rosterCount = configStore.roster.length;

  return (
    <>
      {/* Dynamic Popover Bubble */}
      {activePanel && (
        <div ref={popupRef} className="dock-tooltip-bubble animate-spring-up">
          {/* 1. WEAR PANEL */}
          {activePanel === 'wear' && (
            <div className="thumb-cards-row">
              {GARMENT_CATALOG.map((wear) => {
                const isSelected = configStore.selectedWearId === wear.id;
                return (
                  <button
                    key={wear.id}
                    className={`thumb-card ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectWear(wear)}
                  >
                    <img src={wear.thumb} alt={wear.name} className="thumb-card-img" />
                    <span className="thumb-card-label">{wear.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. DESIGN PATTERN PANEL */}
          {activePanel === 'pattern' && (
            <div className="thumb-cards-row">
              {currentWear.patterns.map((pattern) => {
                const isSelected = configStore.selectedPatternId === pattern.id;
                return (
                  <button
                    key={pattern.id}
                    className={`thumb-card ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectPattern(pattern)}
                  >
                    <img src={pattern.thumb} alt={pattern.name} className="thumb-card-img pattern-thumb" />
                    <span className="thumb-card-label">{pattern.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 3. COLOR PANEL */}
          {activePanel === 'color' && (
            <div className="tooltip-color-wrap">
              <div className="layer-numbers-bar">
                {parts.map((part, idx) => {
                  const isActive = activePartId === part.id;
                  return (
                    <button
                      key={part.id}
                      className={`layer-num-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        if (sportswearPlugin) sportswearPlugin.activePartId = part.id;
                      }}
                    >
                      <span className="layer-dot" style={{ backgroundColor: part.color }} />
                      <span className="layer-num">#{idx + 1}</span>
                    </button>
                  );
                })}
              </div>

              <div className="swatch-ribbon">
                {COLOR_PALETTE.map((hex) => {
                  const currentPart = parts.find((p) => p.id === activePartId);
                  const isSelected = currentPart?.color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      className={`micro-swatch ${isSelected ? 'selected' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => {
                        if (sportswearPlugin && activePartId) {
                          sportswearPlugin.setPartColor(activePartId, hex);
                        }
                      }}
                    />
                  );
                })}

                {activePartId && (
                  <label className="native-picker-trigger" title="Custom Color">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    <input
                      type="color"
                      value={parts.find((p) => p.id === activePartId)?.color || '#ffffff'}
                      onChange={(e) => sportswearPlugin?.setPartColor(activePartId, e.target.value)}
                      className="hidden-color-input"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* 4. FABRIC PANEL */}
          {activePanel === 'texture' && (
            <div className="tooltip-pills-row">
              {(['mesh', 'knit', 'smooth'] as const).map((type) => {
                const isSelected = fabricType === type;
                return (
                  <button
                    key={type}
                    className={`micro-pill-btn ${isSelected ? 'active' : ''}`}
                    onClick={() => {
                      if (sportswearPlugin) sportswearPlugin.fabricType = type;
                    }}
                  >
                    <span className="pill-text">
                      {type === 'mesh' ? 'Mesh' : type === 'knit' ? 'Knit' : 'Smooth'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 5. LOGO PANEL */}
          {activePanel === 'logo' && (
            <div className="tooltip-logo-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />

              <button
                className="micro-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span>Upload Logo</span>
              </button>

              {logoCount > 0 && (
                <div className="chips-scroller">
                  {logos
                    .filter((l) => !l.isText)
                    .map((logo) => {
                      const isSelected = selectedLogoId === logo.id;
                      return (
                        <div
                          key={logo.id}
                          className={`micro-chip ${isSelected ? 'active' : ''}`}
                          onClick={() => {
                            if (sportswearPlugin) sportswearPlugin.selectedLogoId = logo.id;
                          }}
                        >
                          <img src={logo.src} alt="" className="chip-img" />
                          <button
                            className="chip-del"
                            onClick={(e) => {
                              e.stopPropagation();
                              sportswearPlugin?.removeLogo(logo.id);
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* 6. TEXT PANEL */}
          {activePanel === 'text' && (
            <div className="tooltip-text-wrap">
              <div className="text-inline-form">
                <input
                  type="text"
                  value={newTextStr}
                  onChange={(e) => setNewTextStr(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddText()}
                  placeholder="Custom Text"
                  className="micro-text-input"
                  autoFocus
                />
                <button
                  className="micro-font-toggle"
                  onClick={() => setSelectedFont((f) => (f === 'Impact' ? 'Arial' : 'Impact'))}
                  title="Toggle Font"
                >
                  {selectedFont === 'Impact' ? 'Impact' : 'Sans'}
                </button>
                <button className="micro-add-btn" onClick={handleAddText} title="Add Text">
                  +
                </button>
              </div>

              <div className="swatch-ribbon" style={{ marginTop: '8px' }}>
                {COLOR_PALETTE.map((hex) => {
                  const activeText = texts.find((t) => t.id === selectedLogoId);
                  const currentHex = activeText?.textColor || selectedTextColor;
                  const isSelected = currentHex.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      className={`micro-swatch ${isSelected ? 'selected' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => handleTextColorSelect(hex)}
                      title={hex}
                    />
                  );
                })}

                <label className="native-picker-trigger" title="Custom Text Color">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <input
                    type="color"
                    value={texts.find((t) => t.id === selectedLogoId)?.textColor || selectedTextColor}
                    onChange={(e) => handleTextColorSelect(e.target.value)}
                    className="hidden-color-input"
                  />
                </label>
              </div>

              {textCount > 0 && (
                <div className="chips-scroller" style={{ marginTop: '8px' }}>
                  {texts.map((textItem) => {
                    const isSelected = selectedLogoId === textItem.id;
                    return (
                      <div
                        key={textItem.id}
                        className={`micro-chip text-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          if (sportswearPlugin) sportswearPlugin.selectedLogoId = textItem.id;
                        }}
                      >
                        <span
                          className="chip-color-dot"
                          style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: textItem.textColor || '#ffffff',
                            display: 'inline-block',
                            marginRight: '4px',
                          }}
                        />
                        <span className="chip-label">{textItem.text}</span>
                        <button
                          className="chip-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            sportswearPlugin?.removeText(textItem.id);
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 7. SIZES & TEAM ROSTER PANEL */}
          {activePanel === 'roster' && (
            <div className="tooltip-roster-wrap">
              <div className="roster-add-row">
                <input
                  type="text"
                  value={rosterName}
                  onChange={(e) => setRosterName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddRosterPlayer()}
                  placeholder="Player Name"
                  className="micro-text-input roster-name-input"
                />
                <input
                  type="text"
                  value={rosterNumber}
                  onChange={(e) => setRosterNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleAddRosterPlayer()}
                  placeholder="#"
                  maxLength={3}
                  className="micro-text-input roster-num-input"
                />
                <select
                  value={rosterSize}
                  onChange={(e) => setRosterSize(e.target.value as GarmentSize)}
                  className="roster-size-select"
                  aria-label="Size"
                >
                  {GARMENT_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
                <button className="micro-add-btn" onClick={handleAddRosterPlayer} title="Add Player">
                  +
                </button>
              </div>

              <div className="roster-size-summary">
                {GARMENT_SIZES.map((sz) => (
                  <span key={sz} className="size-count-pill">
                    <strong>{sz}</strong> {configStore.sizeBreakdown[sz]}
                  </span>
                ))}
              </div>

              <div className="roster-list">
                {configStore.roster.map((entry) => {
                  const isActive = configStore.activeRosterId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className={`roster-row ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        configStore.setActiveRosterId(entry.id);
                        sportswearPlugin?.applyRosterPlayer(entry.name, entry.number);
                      }}
                    >
                      <span className="roster-badge">#{entry.number}</span>
                      <span className="roster-player-name">{entry.name}</span>
                      <select
                        value={entry.size}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          configStore.updateRosterPlayer(entry.id, {
                            size: e.target.value as GarmentSize,
                          })
                        }
                        className="roster-row-size"
                        aria-label={`Size for ${entry.name}`}
                      >
                        {GARMENT_SIZES.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      <button
                        className="chip-del"
                        onClick={(e) => {
                          e.stopPropagation();
                          configStore.removeRosterPlayer(entry.id);
                        }}
                        title="Remove Player"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. FINISHING PANEL */}
          {activePanel === 'finishing' && (
            <div className="tooltip-finishing-wrap">
              <button
                className="micro-order-btn"
                onClick={() => {
                  setActivePanel(null);
                  if (sportswearPlugin) {
                    configStore.setOrderScreenshots(sportswearPlugin.generateScreenshots());
                  }
                  configStore.setShowOrderForm(true);
                }}
              >
                <span>Finish &amp; Order ({rosterCount} pcs)</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Dynamic Interactive Dock */}
      <nav className="alive-bottom-dock">
        {/* 1. Wear Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'wear' ? 'active' : ''}`}
          onClick={() => togglePanel('wear')}
          aria-label="Wear"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z" />
            </svg>
          </div>
          <span className="dock-label">{currentWear.name}</span>
        </button>

        {/* 2. Pattern Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'pattern' ? 'active' : ''}`}
          onClick={() => togglePanel('pattern')}
          aria-label="Pattern"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </div>
          <span className="dock-label">Pattern</span>
        </button>

        {/* 3. Color Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'color' ? 'active' : ''}`}
          onClick={() => togglePanel('color')}
          aria-label="Color"
        >
          <div className="dock-icon-wrap">
            <span
              className="live-color-badge"
              style={{ backgroundColor: activePart?.color || '#ffffff' }}
            />
          </div>
          <span className="dock-label">Color</span>
        </button>

        {/* 4. Fabric Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'texture' ? 'active' : ''}`}
          onClick={() => togglePanel('texture')}
          aria-label="Fabric"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
            </svg>
          </div>
          <span className="dock-label capitalize">{fabricType}</span>
        </button>

        {/* 5. Logo Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'logo' ? 'active' : ''}`}
          onClick={() => togglePanel('logo')}
          aria-label="Logo"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            {logoCount > 0 && <span className="live-count-pill">{logoCount}</span>}
          </div>
          <span className="dock-label">Logo</span>
        </button>

        {/* 6. Text Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'text' ? 'active' : ''}`}
          onClick={() => togglePanel('text')}
          aria-label="Text"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="4 7 4 4 20 4 20 7" />
              <line x1="9" y1="20" x2="15" y2="20" />
              <line x1="12" y1="4" x2="12" y2="20" />
            </svg>
            {textCount > 0 && <span className="live-count-pill">{textCount}</span>}
          </div>
          <span className="dock-label">Text</span>
        </button>

        {/* 7. Roster & Sizes Button */}
        <button
          className={`mobile-dock-btn ${activePanel === 'roster' ? 'active' : ''}`}
          onClick={() => togglePanel('roster')}
          aria-label="Roster"
        >
          <div className="dock-icon-wrap has-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 00-3-3.87" />
              <path d="M16 3.13a4 4 0 010 7.75" />
            </svg>
            {rosterCount > 0 && <span className="live-count-pill">{rosterCount}</span>}
          </div>
          <span className="dock-label">Roster</span>
        </button>

        {/* 8. Finish Button */}
        <button
          className={`mobile-dock-btn finishing ${activePanel === 'finishing' ? 'active' : ''}`}
          onClick={() => togglePanel('finishing')}
          aria-label="Finish"
        >
          <div className="dock-icon-wrap">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <span className="dock-label">Finish</span>
        </button>
      </nav>
    </>
  );
});
