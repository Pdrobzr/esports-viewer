import { useEffect, useRef } from 'react';
import { formatLocalDateTime } from '../utils/formatters.js';
import { BellIcon, CheckIcon, TrashIcon } from './Icons.jsx';

const TYPE_LABELS = {
  live: { text: 'AO VIVO', cls: 'notif-badge-live' },
  upcoming: { text: 'EM BREVE', cls: 'notif-badge-upcoming' },
  result: { text: 'RESULTADO', cls: 'notif-badge-result' },
  info: { text: 'SISTEMA', cls: 'notif-badge-info' },
};

export default function NotificationsPopover({
  isOpen,
  onToggle,
  onClose,
  notifications,
  unreadCount,
  browserPermission,
  onRequestBrowserPermission,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  onSelectNotificationMatch,
  onOpenProfileSettings,
}) {
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        onClose();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  return (
    <div className="notif-wrapper" ref={wrapRef}>
      <button
        type="button"
        className={`btn-icon notif-trigger ${unreadCount > 0 ? 'has-unread' : ''}`}
        onClick={onToggle}
        aria-label={`Notificações (${unreadCount} não lidas)`}
        aria-expanded={isOpen}
        title="Central de notificações dos seus times"
      >
        <BellIcon size={16} />
        {unreadCount > 0 && (
          <span className="notif-counter">{unreadCount > 9 ? '9+' : unreadCount}</span>
        )}
      </button>

      {isOpen && (
        <div className="notif-popover" role="region" aria-label="Central de notificações">
          <div className="notif-popover-header">
            <div>
              <strong>Notificações</strong>
              <span className="notif-sub-count">
                {unreadCount > 0 ? `${unreadCount} nova(s)` : 'Tudo em dia'}
              </span>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-link-btn"
                onClick={onMarkAllAsRead}
              >
                <CheckIcon size={13} />
                Marcar lidas
              </button>
            )}
          </div>

          {browserPermission === 'default' && (
            <div className="notif-permission-bar">
              <span>Ative alertas do navegador para ser avisado quando seu time jogar.</span>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '5px 10px', fontSize: '0.75rem' }}
                onClick={onRequestBrowserPermission}
              >
                Ativar alertas
              </button>
            </div>
          )}

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div className="notif-empty">
                <p>Nenhuma notificação ainda.</p>
                <span>
                  Vincule seus times favoritos para receber alertas de jogos ao vivo, horários e resultados.
                </span>
              </div>
            ) : (
              notifications.map((item) => {
                const badge = TYPE_LABELS[item.type] || TYPE_LABELS.info;
                return (
                  <div
                    key={item.id}
                    className={`notif-item ${item.is_read ? '' : 'unread'}`}
                  >
                    <button
                      type="button"
                      className="notif-item-main"
                      onClick={() => {
                        onMarkAsRead(item.id);
                        if (item.match_id) {
                          onSelectNotificationMatch(item.match_id);
                          onClose();
                        }
                      }}
                    >
                      <div className="notif-item-top">
                        <span className={`notif-badge ${badge.cls}`}>{badge.text}</span>
                        <span className="notif-time">
                          {formatLocalDateTime(item.created_at)}
                        </span>
                      </div>
                      <div className="notif-title">{item.title}</div>
                      <div className="notif-body">{item.body}</div>
                    </button>

                    <button
                      type="button"
                      className="notif-delete-btn"
                      onClick={() => onDelete(item.id)}
                      aria-label="Remover notificação"
                      title="Remover"
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="notif-popover-footer">
            <button
              type="button"
              className="notif-link-btn"
              onClick={() => {
                onClose();
                onOpenProfileSettings();
              }}
            >
              Gerenciar times e preferências →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
