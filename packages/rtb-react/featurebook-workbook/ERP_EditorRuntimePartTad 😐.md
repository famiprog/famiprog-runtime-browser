## feature_MRH_move_resize_handles 😐

### 😐 On click to select/drag, the component is also clicked

The initial intention was:

> Clicks etc. don't reach the app (e.g. a button's `onClick`, a checkbox toggle, a link): the area blocks them, after select / move / resize got them.

However, the implementation did only some `preventDefault()`, on some. The visual feedback was still there (e.g. button press, checkbox change). So we removed the impl that was only half doing the job.

For reliable solution, we need a glass. Hence refactor needed, because we need to relay somehow the events from the glass to `react-moveable`. Because the glass would prevent also `react-moveable` to work.