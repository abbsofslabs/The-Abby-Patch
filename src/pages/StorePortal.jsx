import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useHref, useNavigate } from 'react-router-dom';
import logo from '../assets/abby-patch-logo.png';
import FabricMotifEditor from '../components/FabricMotifEditor';
import { useAuth } from '../context/AuthContext';
import { cropImageToBlob } from '../utils/fabricMotif';
import {
  createFabric,
  deleteFabricWithImage,
  fetchFabricsForStore,
  mapFabricRow,
  uploadFabricImage,
} from '../utils/supabase/fabrics';
import { createStore, fetchStoreByOwner, updateStore } from '../utils/supabase/stores';

export default function StorePortal() {
  const { user, profile, signOut, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const demoHref = useHref('/store/demo');
  const motifImageRef = useRef(null);
  const [store, setStore] = useState(null);
  const [fabrics, setFabrics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingFabricId, setDeletingFabricId] = useState(null);
  const [confirmDeleteFabricId, setConfirmDeleteFabricId] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showAccountDelete, setShowAccountDelete] = useState(false);
  const [accountConfirmText, setAccountConfirmText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [storeName, setStoreName] = useState('');
  const [address, setAddress] = useState('');
  const [storeEmail, setStoreEmail] = useState(user?.email ?? '');

  const [fabricName, setFabricName] = useState('');
  const [pricePerYard, setPricePerYard] = useState('12.99');
  const [primaryColor, setPrimaryColor] = useState('#C4898C');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [editorMode, setEditorMode] = useState('eyedropper');
  const [cropRect, setCropRect] = useState(null);
  const [motifWidthIn, setMotifWidthIn] = useState('6');
  const [motifHeightIn, setMotifHeightIn] = useState('6');

  const loadStore = useCallback(async () => {
    if (!user) {
      return;
    }

    setLoading(true);
    setError('');

    try {
      const existingStore = await fetchStoreByOwner(user.id);
      setStore(existingStore);
      if (existingStore) {
        setStoreName(existingStore.store_name);
        setAddress(existingStore.address);
        setStoreEmail(existingStore.email);
        const rows = await fetchFabricsForStore(existingStore.id);
        setFabrics(rows.map((row) => mapFabricRow(row, existingStore.store_name)));
      }
    } catch (loadError) {
      setError(loadError.message || 'Unable to load store.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      setCropRect(null);
      return undefined;
    }

    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    setCropRect(null);
    setEditorMode('eyedropper');
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  if (profile && profile.role !== 'store') {
    return <Navigate to="/design" replace />;
  }

  const resetFabricForm = () => {
    setFabricName('');
    setImageFile(null);
    setCropRect(null);
    setPrimaryColor('#C4898C');
    setMotifWidthIn('6');
    setMotifHeightIn('6');
    setEditorMode('eyedropper');
  };

  const handleSaveStore = async (event) => {
    event.preventDefault();
    if (!user) {
      return;
    }

    setSavingStore(true);
    setError('');
    setNotice('');

    try {
      if (store) {
        const updated = await updateStore({
          storeId: store.id,
          storeName: storeName.trim(),
          address: address.trim(),
          email: storeEmail.trim(),
        });
        setStore(updated);
        setNotice('Store profile updated.');
        return;
      }

      const created = await createStore({
        ownerId: user.id,
        storeName: storeName.trim(),
        address: address.trim(),
        email: storeEmail.trim(),
      });
      setStore(created);
      setNotice('Store profile saved. You can upload fabrics now.');
    } catch (saveError) {
      setError(saveError.message || 'Unable to save store profile.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleUploadFabric = async (event) => {
    event.preventDefault();
    if (!store || !user || !imageFile) {
      setError('Choose a fabric image before uploading.');
      return;
    }

    const width = Number(motifWidthIn);
    const height = Number(motifHeightIn);
    if (!(width > 0) || !(height > 0)) {
      setError('Enter how many inches wide and tall one print block is.');
      return;
    }

    if (!cropRect || cropRect.w < 0.02 || cropRect.h < 0.02) {
      setError('Drag a box around one full print block on the photo.');
      setEditorMode('crop');
      return;
    }

    const img = motifImageRef.current;
    if (!img?.naturalWidth) {
      setError('Wait for the photo to finish loading, then try again.');
      return;
    }

    setUploading(true);
    setError('');
    setNotice('');

    try {
      const croppedBlob = await cropImageToBlob(img, cropRect);
      const croppedFile = new File([croppedBlob], `${fabricName.trim() || 'fabric'}-motif.jpg`, {
        type: 'image/jpeg',
      });
      const imageUrl = await uploadFabricImage(user.id, croppedFile);
      const created = await createFabric({
        storeId: store.id,
        name: fabricName.trim() || 'Fabric',
        imageUrl,
        pricePerYard: Number(pricePerYard),
        primaryColor,
        motifWidthIn: width,
        motifHeightIn: height,
      });
      setFabrics((prev) => [mapFabricRow(created, store.store_name), ...prev]);
      resetFabricForm();
      setNotice(
        'Fabric added with print size. Customers will see the pattern tiled on their quilt grid.'
      );
    } catch (uploadError) {
      setError(uploadError.message || 'Unable to upload fabric.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFabric = async (fabric) => {
    setDeletingFabricId(fabric.id);
    setError('');
    setNotice('');

    try {
      await deleteFabricWithImage(fabric);
      setFabrics((prev) => prev.filter((item) => item.id !== fabric.id));
      setConfirmDeleteFabricId(null);
      setNotice(`Removed “${fabric.name}” from your catalog.`);
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete fabric.');
    } finally {
      setDeletingFabricId(null);
    }
  };

  const accountConfirmTarget = (store?.store_name || user?.email || 'DELETE').trim();
  const accountConfirmMatches =
    accountConfirmText.trim().toLowerCase() === accountConfirmTarget.toLowerCase();

  const handleDeleteAccount = async () => {
    if (!accountConfirmMatches) {
      setError(`Type “${accountConfirmTarget}” to confirm account deletion.`);
      return;
    }

    setDeletingAccount(true);
    setError('');
    setNotice('');

    try {
      await deleteAccount();
      navigate('/', { replace: true });
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete account.');
      setDeletingAccount(false);
    }
  };

  return (
    <div className="abby-patch abby-patch__store-page">
      <div className="abby-patch__store-shell">
        <header className="abby-patch__store-topbar">
          <div className="abby-patch__store-topbar-copy">
            <img src={logo} alt="The Abby Patch" className="abby-patch__logo" />
            <p className="abby-patch__store-kicker">Store account</p>
            <h1 className="abby-patch__store-heading">Shop dashboard</h1>
            <p className="abby-patch__store-lede">
              List your shop and upload fabrics with a real print size so customers see the pattern
              on their quilt.
            </p>
          </div>
          <div className="abby-patch__header-actions abby-patch__store-actions">
            <a
              href={demoHref}
              target="_blank"
              rel="noreferrer"
              className="abby-patch__button abby-patch__store-action-btn"
            >
              Open demo designer
            </a>
            <span className="abby-patch__user-email">{user?.email}</span>
            <button
              type="button"
              className="abby-patch__button abby-patch__button--secondary abby-patch__store-action-btn"
              onClick={signOut}
            >
              Sign out
            </button>
          </div>
        </header>

        <section className="abby-patch__panel abby-patch__store-section abby-patch__demo-card">
          <h2 className="abby-patch__section-title">Customer demo</h2>
          <p className="abby-patch__tool-box-desc">
            Open the quilt designer in a new tab to walk a customer through the product. You can
            save demo patterns on this store account and reopen them anytime.
          </p>
          <a
            href={demoHref}
            target="_blank"
            rel="noreferrer"
            className="abby-patch__button abby-patch__store-action-btn"
          >
            Open demo designer in a new tab
          </a>
        </section>

        <ol className="abby-patch__store-steps">
          <li>
            <span className="abby-patch__store-step-num" aria-hidden="true">
              1
            </span>
            <span>Save your store profile</span>
          </li>
          <li>
            <span className="abby-patch__store-step-num" aria-hidden="true">
              2
            </span>
            <span>Upload a fabric photo</span>
          </li>
          <li>
            <span className="abby-patch__store-step-num" aria-hidden="true">
              3
            </span>
            <span>Eyedrop the main color and box one print repeat</span>
          </li>
          <li>
            <span className="abby-patch__store-step-num" aria-hidden="true">
              4
            </span>
            <span>Enter that print’s size in inches</span>
          </li>
        </ol>

        {loading ? (
          <p className="abby-patch__auth-loading">Loading store…</p>
        ) : (
          <>
            <section className="abby-patch__panel abby-patch__store-section">
              <h2 className="abby-patch__section-title">Store information</h2>
              <p className="abby-patch__tool-box-desc">
                Customers search by your store name to find your fabrics.
              </p>
              <form className="abby-patch__store-form" onSubmit={handleSaveStore}>
                <div className="abby-patch__input-group abby-patch__input-group--full">
                  <label htmlFor="store-name">Store name</label>
                  <input
                    id="store-name"
                    value={storeName}
                    onChange={(event) => setStoreName(event.target.value)}
                    autoComplete="organization"
                    required
                  />
                </div>
                <div className="abby-patch__input-group abby-patch__input-group--full">
                  <label htmlFor="store-address">Address</label>
                  <input
                    id="store-address"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    autoComplete="street-address"
                    required
                  />
                </div>
                <div className="abby-patch__input-group abby-patch__input-group--full">
                  <label htmlFor="store-email">Contact email</label>
                  <input
                    id="store-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={storeEmail}
                    onChange={(event) => setStoreEmail(event.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="abby-patch__button abby-patch__store-action-btn"
                  disabled={savingStore}
                >
                  {savingStore
                    ? 'Saving…'
                    : store
                      ? 'Update store profile'
                      : 'Save store profile'}
                </button>
              </form>
            </section>

            {store ? (
              <section className="abby-patch__panel abby-patch__store-section">
                <h2 className="abby-patch__section-title">Upload fabric</h2>
                <p className="abby-patch__tool-box-desc">
                  Photo + eyedropper color + one print block + its real size in inches. The quilt
                  grid will crop or tile that print to match each block.
                </p>
                <form className="abby-patch__store-form" onSubmit={handleUploadFabric}>
                  <div className="abby-patch__input-group abby-patch__input-group--full">
                    <label htmlFor="fabric-name">Fabric name</label>
                    <input
                      id="fabric-name"
                      value={fabricName}
                      onChange={(event) => setFabricName(event.target.value)}
                      placeholder="e.g. Meadow floral"
                      enterKeyHint="next"
                    />
                  </div>
                  <div className="abby-patch__input-group abby-patch__input-group--full">
                    <label htmlFor="fabric-price">Price per yard ($)</label>
                    <input
                      id="fabric-price"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={pricePerYard}
                      onChange={(event) => setPricePerYard(event.target.value)}
                      required
                    />
                  </div>
                  <div className="abby-patch__input-group abby-patch__input-group--full">
                    <label htmlFor="fabric-image">Fabric image</label>
                    <input
                      id="fabric-image"
                      className="abby-patch__store-file-input"
                      type="file"
                      accept="image/*"
                      onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
                      required
                    />
                  </div>

                  {imagePreview && (
                    <FabricMotifEditor
                      imageUrl={imagePreview}
                      imageRef={motifImageRef}
                      primaryColor={primaryColor}
                      onPrimaryColorChange={setPrimaryColor}
                      cropRect={cropRect}
                      onCropRectChange={setCropRect}
                      motifWidthIn={motifWidthIn}
                      motifHeightIn={motifHeightIn}
                      onMotifWidthChange={setMotifWidthIn}
                      onMotifHeightChange={setMotifHeightIn}
                      mode={editorMode}
                      onModeChange={setEditorMode}
                    />
                  )}

                  <button
                    type="submit"
                    className="abby-patch__button abby-patch__store-action-btn"
                    disabled={uploading}
                  >
                    {uploading ? 'Uploading…' : 'Add fabric to catalog'}
                  </button>
                </form>
              </section>
            ) : (
              <section className="abby-patch__panel abby-patch__store-section">
                <h2 className="abby-patch__section-title">Upload fabric</h2>
                <p className="abby-patch__tool-box-desc">
                  Save your store information first, then you can upload fabric images here.
                </p>
              </section>
            )}

            {store && (
              <section className="abby-patch__panel abby-patch__store-section">
                <h2 className="abby-patch__section-title">
                  Your fabrics ({fabrics.length})
                </h2>
                <p className="abby-patch__tool-box-desc">
                  Remove fabrics you no longer carry. Customers will stop seeing them in search.
                </p>
                {fabrics.length ? (
                  <ul className="abby-patch__store-fabric-list">
                    {fabrics.map((fabric) => {
                      const confirming = confirmDeleteFabricId === fabric.id;
                      const busy = deletingFabricId === fabric.id;

                      return (
                        <li key={fabric.id} className="abby-patch__store-fabric-card">
                          <img src={fabric.imageUrl} alt="" />
                          <div className="abby-patch__store-fabric-card-body">
                            <strong>{fabric.name}</strong>
                            <p>
                              {fabric.primaryColor.toUpperCase()} · $
                              {fabric.pricePerYard.toFixed(2)}/yd
                              {fabric.motifWidthIn && fabric.motifHeightIn
                                ? ` · print ${fabric.motifWidthIn}×${fabric.motifHeightIn}″`
                                : ''}
                            </p>

                            {confirming ? (
                              <div className="abby-patch__store-fabric-confirm">
                                <p>Delete this fabric permanently?</p>
                                <div className="abby-patch__store-fabric-actions">
                                  <button
                                    type="button"
                                    className="abby-patch__button abby-patch__button--danger abby-patch__store-action-btn"
                                    onClick={() => handleDeleteFabric(fabric)}
                                    disabled={busy}
                                  >
                                    {busy ? 'Deleting…' : 'Yes, delete'}
                                  </button>
                                  <button
                                    type="button"
                                    className="abby-patch__button abby-patch__button--secondary abby-patch__store-action-btn"
                                    onClick={() => setConfirmDeleteFabricId(null)}
                                    disabled={busy}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="abby-patch__store-fabric-actions">
                                <button
                                  type="button"
                                  className="abby-patch__tool-button abby-patch__tool-button--danger abby-patch__store-touch-btn"
                                  onClick={() => setConfirmDeleteFabricId(fabric.id)}
                                  disabled={Boolean(deletingFabricId)}
                                >
                                  Delete fabric
                                </button>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p>No fabrics uploaded yet.</p>
                )}
              </section>
            )}

            <section className="abby-patch__panel abby-patch__store-section abby-patch__store-danger">
              <h2 className="abby-patch__section-title">Delete account</h2>
              <p className="abby-patch__tool-box-desc">
                Permanently remove your store listing, all fabric uploads, and this sign-in. This
                cannot be undone.
              </p>

              {!showAccountDelete ? (
                <button
                  type="button"
                  className="abby-patch__button abby-patch__button--danger abby-patch__store-action-btn"
                  onClick={() => {
                    setShowAccountDelete(true);
                    setAccountConfirmText('');
                    setError('');
                  }}
                >
                  Delete my store account
                </button>
              ) : (
                <div className="abby-patch__store-account-delete">
                  <p className="abby-patch__store-account-delete-warning">
                    Type <strong>{accountConfirmTarget}</strong> to confirm.
                  </p>
                  <div className="abby-patch__input-group abby-patch__input-group--full">
                    <label htmlFor="account-delete-confirm">Confirmation</label>
                    <input
                      id="account-delete-confirm"
                      value={accountConfirmText}
                      onChange={(event) => setAccountConfirmText(event.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={accountConfirmTarget}
                    />
                  </div>
                  <div className="abby-patch__store-fabric-actions">
                    <button
                      type="button"
                      className="abby-patch__button abby-patch__button--danger abby-patch__store-action-btn"
                      onClick={handleDeleteAccount}
                      disabled={deletingAccount || !accountConfirmMatches}
                    >
                      {deletingAccount ? 'Deleting account…' : 'Permanently delete account'}
                    </button>
                    <button
                      type="button"
                      className="abby-patch__button abby-patch__button--secondary abby-patch__store-action-btn"
                      onClick={() => {
                        setShowAccountDelete(false);
                        setAccountConfirmText('');
                      }}
                      disabled={deletingAccount}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}

        {notice && <p className="abby-patch__auth-notice">{notice}</p>}
        {error && <p className="abby-patch__auth-error">{error}</p>}

        <p className="abby-patch__store-footnote">
          <Link to="/">Back to home</Link>
        </p>
      </div>
    </div>
  );
}
