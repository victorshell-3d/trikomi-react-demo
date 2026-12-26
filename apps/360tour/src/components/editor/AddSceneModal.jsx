import { createState } from '@trikomi/core/ui';

const AddSceneModal = (props) => {
  const readIsOpen = () => (typeof props.isOpen === 'function' ? props.isOpen() : Boolean(props.isOpen));
  const state = createState({ sceneName: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!state.sceneName.trim()) return;
    props.onAdd(state.sceneName);
    state.sceneName = '';
    props.onClose();
  };

  return (
    <>
      {() => {
        if (!readIsOpen()) return null;
        return (
          <div className="modal-overlay">
            <div className="modal-box modal-sm">
              <div className="modal-head">
                <span className="modal-head-title">Add New Scene</span>
                <button className="modal-close-btn" onClick={props.onClose}>×</button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleSubmit}>
                  <label className="label">Scene Name</label>
                  <input
                    type="text"
                    value={() => state.sceneName}
                    onInput={(e) => { state.sceneName = e.currentTarget.value; }}
                    className="input-field"
                    placeholder="e.g., Living Room"
                    autoFocus
                  />
                  <div className="flex gap-2" style={{ marginTop: '16px' }}>
                    <button type="button" onClick={props.onClose} className="btn btn-secondary" style={{ flex: 1 }}>Cancel</button>
                    <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Add</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        );
      }}
    </>
  );
};

export default AddSceneModal;
