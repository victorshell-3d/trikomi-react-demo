import { makeAutoObservable } from 'mobx';

function readHashPath() {
  const raw = window.location.hash || '#/';
  const cleaned = raw.startsWith('#') ? raw.slice(1) : raw;
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

class HashRouterStore {
  fullPath = readHashPath();

  constructor() {
    makeAutoObservable(this);
    if (typeof window !== 'undefined') {
      window.addEventListener('hashchange', () => {
        this.syncFromWindow();
      });
    }
  }

  syncFromWindow() {
    this.fullPath = readHashPath();
  }

  get pathname() {
    const idx = this.fullPath.indexOf('?');
    return idx >= 0 ? this.fullPath.slice(0, idx) : this.fullPath;
  }

  get search() {
    const idx = this.fullPath.indexOf('?');
    return idx >= 0 ? this.fullPath.slice(idx) : '';
  }

  navigate(to, options) {
    const target = to.startsWith('/') ? to : `/${to}`;
    const nextHash = `#${target}`;
    if (options?.replace) {
      window.history.replaceState(null, '', nextHash);
      this.syncFromWindow();
    } else if (window.location.hash !== nextHash) {
      window.location.hash = target;
    } else {
      this.syncFromWindow();
    }
  }

  match(pattern) {
    const p = this.pathname;
    if (pattern === p) return {};
    const patParts = pattern.split('/').filter(Boolean);
    const curParts = p.split('/').filter(Boolean);
    if (patParts.length !== curParts.length) return null;
    const params = {};
    for (let i = 0; i < patParts.length; i++) {
      if (patParts[i].startsWith(':')) {
        params[patParts[i].slice(1)] = decodeURIComponent(curParts[i]);
      } else if (patParts[i] !== curParts[i]) {
        return null;
      }
    }
    return params;
  }
}

export const router = new HashRouterStore();

export function navigate(to, options) {
  router.navigate(to, options);
}

export function getRouteParams(pattern) {
  return router.match(pattern) || {};
}

export function Link(props) {
  const href = `#${props.to.startsWith('/') ? props.to : `/${props.to}`}`;
  return (
    <a
      href={href}
      className={props.className}
      style={props.style}
      title={props.title}
      onClick={(e) => {
        e.preventDefault();
        navigate(props.to);
        props.onClick?.(e);
      }}
    >
      {props.children}
    </a>
  );
}
