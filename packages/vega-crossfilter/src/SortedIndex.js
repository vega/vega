import {array32} from './arrays.js';
import {bisector, permute} from 'd3-array';
import {ascending} from 'vega-util';

const bisectLeft = bisector(ascending).left;

/**
 * Maintains a list of values, sorted by key.
 */
export default function SortedIndex() {
  let index = array32(0),
      value = [],
      size = 0;

  function insert(key, data, base) {
    if (!data.length) return [];

    const n0 = size,
        n1 = data.length,
        addi = array32(n1);
    let addv = Array(n1),
        oldv, oldi, i;

    for (i=0; i<n1; ++i) {
      addv[i] = key(data[i]);
      addi[i] = i;
    }
    addv = sort(addv, addi);

    // shift added indices to absolute positions in the data array,
    // the stored index and the caller both use these coordinates
    for (i=0; i<n1; ++i) {
      addi[i] += base;
    }

    if (n0) {
      oldv = value;
      oldi = index;
      value = Array(n0 + n1);
      index = array32(n0 + n1);
      merge(oldv, oldi, n0, addv, addi, n1, value, index);
    } else {
      value = addv;
      index = addi;
    }
    size = n0 + n1;

    return {index: addi, value: addv};
  }

  function remove(num, map) {
    // map: index -> remove
    const n = size;
    let idx, i, j;

    // seek forward to first removal
    for (i=0; !map[index[i]] && i<n; ++i);

    // condense index and value arrays
    for (j=i; i<n; ++i) {
      if (!map[idx=index[i]]) {
        index[j] = idx;
        value[j] = value[i];
        ++j;
      }
    }

    size = n - num;
  }

  function reindex(map) {
    for (let i=0, n=size; i<n; ++i) {
      index[i] = map[index[i]];
    }
  }

  function bisect(range, array) {
    let n;
    if (array) {
      n = array.length;
    } else {
      array = value;
      n = size;
    }
    return [
      bisectLeft(array, range[0], 0, n),
      bisectLeft(array, range[1], 0, n)
    ];
  }

  return {
    insert:  insert,
    remove:  remove,
    bisect:  bisect,
    reindex: reindex,
    index:   () => index,
    size:    () => size
  };
}

function sort(values, index) {
  values.sort.call(index, (a, b) => ascending(values[a], values[b]));
  return permute(values, index);
}

function merge(value0, index0, n0, value1, index1, n1, value, index) {
  let i0 = 0, i1 = 0, i;

  for (i=0; i0 < n0 && i1 < n1; ++i) {
    if (ascending(value0[i0], value1[i1]) < 0) {
      value[i] = value0[i0];
      index[i] = index0[i0++];
    } else {
      value[i] = value1[i1];
      index[i] = index1[i1++];
    }
  }

  for (; i0 < n0; ++i0, ++i) {
    value[i] = value0[i0];
    index[i] = index0[i0];
  }

  for (; i1 < n1; ++i1, ++i) {
    value[i] = value1[i1];
    index[i] = index1[i1];
  }
}
