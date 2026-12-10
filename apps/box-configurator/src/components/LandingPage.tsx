import React from 'react';
import { observer } from 'mobx-react-lite';
import { configStore } from '../store/ConfigStore';

export const LandingPage = observer(() => {
  if (!configStore.landingPageOpen) return null;

  return (
    <div className="landing-page">
      <div className="landing-header" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <img src={`${import.meta.env.BASE_URL}logos/box.png`} style={{ height: '48px', width: 'auto', objectFit: 'contain', marginBottom: '12px' }} alt="Box Logo" />
        <h1>Select Your Box Template</h1>
        <p>Choose one of our premium pre-engineered box designs to start customizing, or start from a blank slate with a custom setup.</p>
      </div>
      <div className="landing-grid">
        {configStore.boxTemplates.map((tpl) => {
          let category = "TUCK END";
          let svgIcon = (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
              <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
          );

          if (tpl.id === 'box-open-tray') {
            category = "OPEN TRAY";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 12L2 12M22 12L18 20H6L2 12M22 12V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v6" />
              </svg>
            );
          } else if (tpl.id === 'box-mailer') {
            category = "MAILER BOX";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 8V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8" />
                <path d="M21 8l-9 6-9-6" />
                <path d="M2 8V4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4" />
              </svg>
            );
          } else if (tpl.id === 'box-custom') {
            category = "CUSTOM SETUP";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            );
          } else if (tpl.id === 'box-kraft-shipping') {
            category = "KRAFT SHIPPING";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 10l3-5h12l3 5v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-8z" />
                <path d="M3 10h18" />
                <path d="M9 14h6" />
              </svg>
            );
          } else if (tpl.id === 'box-white-tall') {
            category = "WHITE TALL BOX";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 7l2-3h10l2 3v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7z" />
                <path d="M5 7h14" />
              </svg>
            );
          } else if (tpl.id === 'box-tall-folding-carton') {
            category = "FOLDING CARTON";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="6" y="4" width="12" height="17" rx="1" />
                <path d="M6 8h12" />
                <path d="M9 4v4" />
              </svg>
            );
          } else if (tpl.id === 'box-telescoping-lift') {
            category = "TELESCOPING BOX";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 11h16v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8z" />
                <path d="M3 7l2-3h14l2 3v3H3V7z" />
              </svg>
            );
          } else if (tpl.id === 'box-gable-carrier') {
            category = "GABLE CARRIER";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 11l3-6h10l3 6v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9z" />
                <path d="M8 5V3h8v2" />
                <path d="M4 11h16" />
              </svg>
            );
          } else if (tpl.id === 'box-drawer-sleeve') {
            category = "DRAWER BOX";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="13" height="10" rx="1" />
                <path d="M15 9h7v6h-7" />
                <line x1="18" y1="12" x2="20" y2="12" />
              </svg>
            );
          } else if (tpl.id === 'box-split-wing') {
            category = "SPLIT WING BOX";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="6" width="16" height="12" rx="1" />
                <line x1="12" y1="6" x2="12" y2="18" />
                <path d="M4 10l-2-2v8l2-2" />
                <path d="M20 10l2-2v8l-2-2" />
              </svg>
            );
          } else if (tpl.id === 'box-paper-bag') {
            category = "PAPER BAG";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8h12l1 13H5L6 8z" />
                <path d="M9 8V6a3 3 0 0 1 6 0v2" />
              </svg>
            );
          } else if (tpl.id === 'box-two-piece-unfold') {
            category = "TWO-PIECE UNFOLD";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9h16v10H4z" />
                <path d="M3 6h18v4H3z" />
              </svg>
            );
          } else if (tpl.id === 'box-rsc-shipping') {
            category = "RSC SHIPPING";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="7" width="18" height="12" rx="1" />
                <line x1="12" y1="7" x2="12" y2="19" />
                <path d="M3 7l3-3h12l3 3" />
              </svg>
            );
          } else if (tpl.id === 'box-hinged-mailer-lid') {
            category = "HINGED MAILER";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="8" rx="1" />
                <path d="M3 11l3-6h12l3 6" />
              </svg>
            );
          } else if (tpl.id === 'box-cube-handle') {
            category = "CARRY-HANDLE CUBE";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="8" width="14" height="12" rx="1" />
                <path d="M9 8a3 3 0 0 1 6 0" />
                <path d="M5 12h14" />
              </svg>
            );
          } else if (tpl.id === 'box-peaked-gable') {
            category = "PEAKED GABLE";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 10l6-6 6 6v10H6V10z" />
                <path d="M6 10h12" />
              </svg>
            );
          } else if (tpl.id === 'box-candy-bonbon') {
            category = "CANDY BONBON";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 8h10l2 2 3-2v8l-3-2-2 2H7l-2-2-3 2V8l3 2 2-2z" />
              </svg>
            );
          } else if (tpl.id === 'box-two-piece-unfold') {
            category = "TWO-PIECE UNFOLD";
            svgIcon = (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9h16v10H4z" />
                <path d="M3 6h18v4H3z" />
              </svg>
            );
          }

          return (
            <div
              key={tpl.id}
              className="landing-card"
              onClick={() => {
                configStore.loadBoxTemplate(tpl.id);
                configStore.setLandingPageOpen(false);
              }}
            >
              <div className="landing-card-preview">
                {svgIcon}
              </div>
              <div className="landing-card-content">
                <div className="landing-card-category">{category}</div>
                <div className="landing-card-title">{tpl.name}</div>
                <div className="landing-card-desc">{tpl.description}</div>
              </div>
              <button className="primary-btn landing-card-btn">
                Select Design
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});
