# Admin Improvement: Drag & Drop Reordering for Mega Menu Columns & Links

## Rationale
Currently, the Menu Builder supports sleek drag-and-drop reordering for top-level menu items. However, if an administrator wants to change the order of columns within a Mega Menu, or reorder the links inside those columns, they have to manually delete and recreate them. This can be time-consuming for large navigation structures.

## Proposed Implementation
1. **Extend `react-dnd` or HTML5 Drag & Drop**: Apply the existing HTML5 drag-and-drop logic (currently used in `MenuBuilder.tsx`) down into the `MenuItemModal.tsx`.
2. **Column Reordering**: Add drag handles to the column cards so they can be dragged left or right to reorder.
3. **Link Reordering**: Add a micro drag handle to each link row inside a column so links can be smoothly dragged up and down.

## Benefits
- **Complete Visual Control**: Gives administrators pixel-perfect control over the entire depth of the navigation tree without ever touching code.
- **Workflow Efficiency**: Eliminates the frustration of deleting and re-typing links just to move them up one slot.
- **Consistent UX**: Matches the premium, interactive feel established by the top-level drag-and-drop interface.
