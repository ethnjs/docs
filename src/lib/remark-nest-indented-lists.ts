import type { List, Parent, Root } from 'mdast';

/**
 * Nest a list under the item above it when it is indented past that item's marker, even if it is
 * not indented far enough for CommonMark.
 *
 * CommonMark puts an item's content at the column after its marker, so a sub-list under `4. Step`
 * needs 3 spaces. With 2, the sub-list becomes its own top-level list and splits the numbered list
 * around it, so the next step renders as a separate list. This moves the sub-list back into the
 * previous item and joins the numbered list again.
 */
export function remarkNestIndentedLists() {
  return (tree: Root) => {
    visit(tree);
  };
}

function visit(parent: Parent) {
  const children = parent.children;
  let i = 1;
  while (i < children.length) {
    const prev = children[i - 1];
    const node = children[i];
    if (prev.type !== 'list' || node.type !== 'list' || !isIndentedUnder(node, prev)) {
      i++;
      continue;
    }

    // Move the indented list into the previous list's last item.
    prev.children[prev.children.length - 1].children.push(node);
    children.splice(i, 1);

    // The list after it may be the rest of the list it split: join it back on.
    const next = children[i];
    if (next?.type === 'list' && continues(prev, next)) {
      prev.children.push(...next.children);
      prev.spread = prev.spread || next.spread;
      if (prev.position && next.position) prev.position.end = next.position.end;
      children.splice(i, 1);
    } else if (prev.position && node.position) {
      prev.position.end = node.position.end;
    }
    // Check the joined list against what now follows it.
  }

  for (const child of children) {
    if ('children' in child) visit(child);
  }
}

function itemColumn(list: List, index: number) {
  return list.children[index]?.position?.start.column;
}

function isIndentedUnder(list: List, above: List) {
  const column = itemColumn(list, 0);
  const aboveColumn = itemColumn(above, above.children.length - 1);
  return column !== undefined && aboveColumn !== undefined && column > aboveColumn;
}

function continues(list: List, next: List) {
  if (Boolean(list.ordered) !== Boolean(next.ordered)) return false;
  if (itemColumn(list, 0) !== itemColumn(next, 0)) return false;
  if (!list.ordered) return true;
  return (next.start ?? 1) === (list.start ?? 1) + list.children.length;
}
