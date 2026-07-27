import { createClient } from './client';
import { deleteFabricImage, fetchFabricsForStore } from './fabrics';
import { deleteStore, fetchStoreByOwner } from './stores';

/**
 * Remove the signed-in user's store listing, fabric images, and auth account.
 * Requires the delete_own_account() SQL function (see store-account-deletion.sql).
 */
export async function deleteOwnAccount(userId) {
  if (!userId) {
    throw new Error('Not signed in.');
  }

  const supabase = createClient();
  const store = await fetchStoreByOwner(userId);

  if (store) {
    const fabricRows = await fetchFabricsForStore(store.id);
    for (const row of fabricRows) {
      if (row.image_url) {
        await deleteFabricImage(row.image_url);
      }
    }
    await deleteStore(store.id);
  }

  const { error } = await supabase.rpc('delete_own_account');
  if (error) {
    const message = (error.message || '').toLowerCase();
    if (
      message.includes('function') &&
      (message.includes('does not exist') || message.includes('could not find'))
    ) {
      throw new Error(
        'Account deletion is not enabled on the database yet. Run supabase/store-account-deletion.sql in the Supabase SQL Editor, then try again.'
      );
    }
    throw error;
  }

  await supabase.auth.signOut();
}