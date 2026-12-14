-- The new menu is live. Prevent old tabs and the retired intake endpoint
-- from creating requests that would be invisible in the new diary.
-- This changes only the old request function. It leaves the records,
-- admin workflows and new intake function untouched.
revoke execute on function public.submit_booking_request(uuid,text,text,text,text,text,text,text,uuid,timestamptz,text,numeric,text,text) from public,anon,authenticated,service_role;

