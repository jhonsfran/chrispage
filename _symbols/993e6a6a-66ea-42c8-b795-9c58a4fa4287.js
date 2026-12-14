// ANGEBOT Nachhilfe - Updated December 14, 2026
function noop() { }
function run(fn) {
    return fn();
}
function blank_object() {
    return Object.create(null);
}
function run_all(fns) {
    fns.forEach(run);
}
function is_function(thing) {
    return typeof thing === 'function';
}
function safe_not_equal(a, b) {
    return a != a ? b == b : a !== b || ((a && typeof a === 'object') || typeof a === 'function');
}
let src_url_equal_anchor;
function src_url_equal(element_src, url) {
    if (!src_url_equal_anchor) {
        src_url_equal_anchor = document.createElement('a');
    }
    src_url_equal_anchor.href = url;
    return element_src === src_url_equal_anchor.href;
}
function is_empty(obj) {
    return Object.keys(obj).length === 0;
}

// Track which nodes are claimed during hydration. Unclaimed nodes can then be removed from the DOM
// at the end of hydration without touching the remaining nodes.
let is_hydrating = false;
function start_hydrating() {
    is_hydrating = true;
}
function end_hydrating() {
    is_hydrating = false;
}
function upper_bound(low, high, key, value) {
    // Return first index of value larger than input value in the range [low, high)
    while (low < high) {
        const mid = low + ((high - low) >> 1);
        if (key(mid) <= value) {
            low = mid + 1;
        }
        else {
            high = mid;
        }
    }
    return low;
}
function init_hydrate(target) {
    if (target.hydrate_init)
        return;
    target.hydrate_init = true;
    // We know that all children have claim_order values since the unclaimed have been detached if target is not <head>
    let children = target.childNodes;
    // If target is <head>, there may be children without claim_order
    if (target.nodeName === 'HEAD') {
        const myChildren = [];
        for (let i = 0; i < children.length; i++) {
            const node = children[i];
            if (node.claim_order !== undefined) {
                myChildren.push(node);
            }
        }
        children = myChildren;
    }
    /*
    * Reorder claimed children optimally.
    * We can reorder claimed children optimally by finding the longest subsequence of
    * nodes that are already claimed in order and only moving the rest. The longest
    * subsequence of nodes that are claimed in order can be found by
    * computing the longest increasing subsequence of .claim_order values.
    *
    * This algorithm is optimal in generating the least amount of reorder operations
    * possible.
    *
    * Proof:
    * We know that, given a set of reordering operations, the nodes that do not move
    * always form an increasing subsequence, since they do not move among each other
    * meaning that they must be already ordered among each other. Thus, the maximal
    * set of nodes that do not move form a longest increasing subsequence.
    */
    // Compute longest increasing subsequence
    // m: subsequence length j => index k of smallest value that ends an increasing subsequence of length j
    const m = new Int32Array(children.length + 1);
    // Predecessor indices + 1
    const p = new Int32Array(children.length);
    m[0] = -1;
    let longest = 0;
    for (let i = 0; i < children.length; i++) {
        const current = children[i].claim_order;
        // Find the largest subsequence length such that it ends in a value less than our current value
        // upper_bound returns first greater value, so we subtract one
        // with fast path for when we are on the current longest subsequence
        const seqLen = ((longest > 0 && children[m[longest]].claim_order <= current) ? longest + 1 : upper_bound(1, longest, idx => children[m[idx]].claim_order, current)) - 1;
        p[i] = m[seqLen] + 1;
        const newLen = seqLen + 1;
        // We can guarantee that current is the smallest value. Otherwise, we would have generated a longer sequence.
        m[newLen] = i;
        longest = Math.max(newLen, longest);
    }
    // The longest increasing subsequence of nodes (initially reversed)
    const lis = [];
    // The rest of the nodes, nodes that will be moved
    const toMove = [];
    let last = children.length - 1;
    for (let cur = m[longest] + 1; cur != 0; cur = p[cur - 1]) {
        lis.push(children[cur - 1]);
        for (; last >= cur; last--) {
            toMove.push(children[last]);
        }
        last--;
    }
    for (; last >= 0; last--) {
        toMove.push(children[last]);
    }
    lis.reverse();
    // We sort the nodes being moved to guarantee that their insertion order matches the claim order
    toMove.sort((a, b) => a.claim_order - b.claim_order);
    // Finally, we move the nodes
    for (let i = 0, j = 0; i < toMove.length; i++) {
        while (j < lis.length && toMove[i].claim_order >= lis[j].claim_order) {
            j++;
        }
        const anchor = j < lis.length ? lis[j] : null;
        target.insertBefore(toMove[i], anchor);
    }
}
function append_hydration(target, node) {
    if (is_hydrating) {
        init_hydrate(target);
        if ((target.actual_end_child === undefined) || ((target.actual_end_child !== null) && (target.actual_end_child.parentNode !== target))) {
            target.actual_end_child = target.firstChild;
        }
        // Skip nodes of undefined ordering
        while ((target.actual_end_child !== null) && (target.actual_end_child.claim_order === undefined)) {
            target.actual_end_child = target.actual_end_child.nextSibling;
        }
        if (node !== target.actual_end_child) {
            // We only insert if the ordering of this node should be modified or the parent node is not target
            if (node.claim_order !== undefined || node.parentNode !== target) {
                target.insertBefore(node, target.actual_end_child);
            }
        }
        else {
            target.actual_end_child = node.nextSibling;
        }
    }
    else if (node.parentNode !== target || node.nextSibling !== null) {
        target.appendChild(node);
    }
}
function insert_hydration(target, node, anchor) {
    if (is_hydrating && !anchor) {
        append_hydration(target, node);
    }
    else if (node.parentNode !== target || node.nextSibling != anchor) {
        target.insertBefore(node, anchor || null);
    }
}
function detach(node) {
    if (node.parentNode) {
        node.parentNode.removeChild(node);
    }
}
function destroy_each(iterations, detaching) {
    for (let i = 0; i < iterations.length; i += 1) {
        if (iterations[i])
            iterations[i].d(detaching);
    }
}
function element(name) {
    return document.createElement(name);
}
function text(data) {
    return document.createTextNode(data);
}
function space() {
    return text(' ');
}
function listen(node, event, handler, options) {
    node.addEventListener(event, handler, options);
    return () => node.removeEventListener(event, handler, options);
}
function attr(node, attribute, value) {
    if (value == null)
        node.removeAttribute(attribute);
    else if (node.getAttribute(attribute) !== value)
        node.setAttribute(attribute, value);
}
function children(element) {
    return Array.from(element.childNodes);
}
function init_claim_info(nodes) {
    if (nodes.claim_info === undefined) {
        nodes.claim_info = { last_index: 0, total_claimed: 0 };
    }
}
function claim_node(nodes, predicate, processNode, createNode, dontUpdateLastIndex = false) {
    // Try to find nodes in an order such that we lengthen the longest increasing subsequence
    init_claim_info(nodes);
    const resultNode = (() => {
        // We first try to find an element after the previous one
        for (let i = nodes.claim_info.last_index; i < nodes.length; i++) {
            const node = nodes[i];
            if (predicate(node)) {
                const replacement = processNode(node);
                if (replacement === undefined) {
                    nodes.splice(i, 1);
                }
                else {
                    nodes[i] = replacement;
                }
                if (!dontUpdateLastIndex) {
                    nodes.claim_info.last_index = i;
                }
                return node;
            }
        }
        // Otherwise, we try to find one before
        // We iterate in reverse so that we don't go too far back
        for (let i = nodes.claim_info.last_index - 1; i >= 0; i--) {
            const node = nodes[i];
            if (predicate(node)) {
                const replacement = processNode(node);
                if (replacement === undefined) {
                    nodes.splice(i, 1);
                }
                else {
                    nodes[i] = replacement;
                }
                if (!dontUpdateLastIndex) {
                    nodes.claim_info.last_index = i;
                }
                else if (replacement === undefined) {
                    // Since we spliced before the last_index, we decrease it
                    nodes.claim_info.last_index--;
                }
                return node;
            }
        }
        // If we can't find any matching node, we create a new one
        return createNode();
    })();
    resultNode.claim_order = nodes.claim_info.total_claimed;
    nodes.claim_info.total_claimed += 1;
    return resultNode;
}
function claim_element_base(nodes, name, attributes, create_element) {
    return claim_node(nodes, (node) => node.nodeName === name, (node) => {
        const remove = [];
        for (let j = 0; j < node.attributes.length; j++) {
            const attribute = node.attributes[j];
            if (!attributes[attribute.name]) {
                remove.push(attribute.name);
            }
        }
        remove.forEach(v => node.removeAttribute(v));
        return undefined;
    }, () => create_element(name));
}
function claim_element(nodes, name, attributes) {
    return claim_element_base(nodes, name, attributes, element);
}
function claim_text(nodes, data) {
    return claim_node(nodes, (node) => node.nodeType === 3, (node) => {
        const dataStr = '' + data;
        if (node.data.startsWith(dataStr)) {
            if (node.data.length !== dataStr.length) {
                return node.splitText(dataStr.length);
            }
        }
        else {
            node.data = dataStr;
        }
    }, () => text(data), true // Text nodes should not update last index since it is likely not worth it to eliminate an increasing subsequence of actual elements
    );
}
function claim_space(nodes) {
    return claim_text(nodes, ' ');
}
function set_data(text, data) {
    data = '' + data;
    if (text.data === data)
        return;
    text.data = data;
}
function toggle_class(element, name, toggle) {
    element.classList[toggle ? 'add' : 'remove'](name);
}

let current_component;
function set_current_component(component) {
    current_component = component;
}

const dirty_components = [];
const binding_callbacks = [];
let render_callbacks = [];
const flush_callbacks = [];
const resolved_promise = /* @__PURE__ */ Promise.resolve();
let update_scheduled = false;
function schedule_update() {
    if (!update_scheduled) {
        update_scheduled = true;
        resolved_promise.then(flush);
    }
}
function add_render_callback(fn) {
    render_callbacks.push(fn);
}
// flush() calls callbacks in this order:
// 1. All beforeUpdate callbacks, in order: parents before children
// 2. All bind:this callbacks, in reverse order: children before parents.
// 3. All afterUpdate callbacks, in order: parents before children. EXCEPT
//    for afterUpdates called during the initial onMount, which are called in
//    reverse order: children before parents.
// Since callbacks might update component values, which could trigger another
// call to flush(), the following steps guard against this:
// 1. During beforeUpdate, any updated components will be added to the
//    dirty_components array and will cause a reentrant call to flush(). Because
//    the flush index is kept outside the function, the reentrant call will pick
//    up where the earlier call left off and go through all dirty components. The
//    current_component value is saved and restored so that the reentrant call will
//    not interfere with the "parent" flush() call.
// 2. bind:this callbacks cannot trigger new flush() calls.
// 3. During afterUpdate, any updated components will NOT have their afterUpdate
//    callback called a second time; the seen_callbacks set, outside the flush()
//    function, guarantees this behavior.
const seen_callbacks = new Set();
let flushidx = 0; // Do *not* move this inside the flush() function
function flush() {
    // Do not reenter flush while dirty components are updated, as this can
    // result in an infinite loop. Instead, let the inner flush handle it.
    // Reentrancy is ok afterwards for bindings etc.
    if (flushidx !== 0) {
        return;
    }
    const saved_component = current_component;
    do {
        // first, call beforeUpdate functions
        // and update components
        try {
            while (flushidx < dirty_components.length) {
                const component = dirty_components[flushidx];
                flushidx++;
                set_current_component(component);
                update(component.$$);
            }
        }
        catch (e) {
            // reset dirty state to not end up in a deadlocked state and then rethrow
            dirty_components.length = 0;
            flushidx = 0;
            throw e;
        }
        set_current_component(null);
        dirty_components.length = 0;
        flushidx = 0;
        while (binding_callbacks.length)
            binding_callbacks.pop()();
        // then, once components are updated, call
        // afterUpdate functions. This may cause
        // subsequent updates...
        for (let i = 0; i < render_callbacks.length; i += 1) {
            const callback = render_callbacks[i];
            if (!seen_callbacks.has(callback)) {
                // ...so guard against infinite loops
                seen_callbacks.add(callback);
                callback();
            }
        }
        render_callbacks.length = 0;
    } while (dirty_components.length);
    while (flush_callbacks.length) {
        flush_callbacks.pop()();
    }
    update_scheduled = false;
    seen_callbacks.clear();
    set_current_component(saved_component);
}
function update($$) {
    if ($$.fragment !== null) {
        $$.update();
        run_all($$.before_update);
        const dirty = $$.dirty;
        $$.dirty = [-1];
        $$.fragment && $$.fragment.p($$.ctx, dirty);
        $$.after_update.forEach(add_render_callback);
    }
}
/**
 * Useful for example to execute remaining `afterUpdate` callbacks before executing `destroy`.
 */
function flush_render_callbacks(fns) {
    const filtered = [];
    const targets = [];
    render_callbacks.forEach((c) => fns.indexOf(c) === -1 ? filtered.push(c) : targets.push(c));
    targets.forEach((c) => c());
    render_callbacks = filtered;
}
const outroing = new Set();
function transition_in(block, local) {
    if (block && block.i) {
        outroing.delete(block);
        block.i(local);
    }
}
function mount_component(component, target, anchor, customElement) {
    const { fragment, after_update } = component.$$;
    fragment && fragment.m(target, anchor);
    if (!customElement) {
        // onMount happens before the initial afterUpdate
        add_render_callback(() => {
            const new_on_destroy = component.$$.on_mount.map(run).filter(is_function);
            // if the component was destroyed immediately
            // it will update the `$$.on_destroy` reference to `null`.
            // the destructured on_destroy may still reference to the old array
            if (component.$$.on_destroy) {
                component.$$.on_destroy.push(...new_on_destroy);
            }
            else {
                // Edge case - component was destroyed immediately,
                // most likely as a result of a binding initialising
                run_all(new_on_destroy);
            }
            component.$$.on_mount = [];
        });
    }
    after_update.forEach(add_render_callback);
}
function destroy_component(component, detaching) {
    const $$ = component.$$;
    if ($$.fragment !== null) {
        flush_render_callbacks($$.after_update);
        run_all($$.on_destroy);
        $$.fragment && $$.fragment.d(detaching);
        // TODO null out other refs, including component.$$ (but need to
        // preserve final state?)
        $$.on_destroy = $$.fragment = null;
        $$.ctx = [];
    }
}
function make_dirty(component, i) {
    if (component.$$.dirty[0] === -1) {
        dirty_components.push(component);
        schedule_update();
        component.$$.dirty.fill(0);
    }
    component.$$.dirty[(i / 31) | 0] |= (1 << (i % 31));
}
function init(component, options, instance, create_fragment, not_equal, props, append_styles, dirty = [-1]) {
    const parent_component = current_component;
    set_current_component(component);
    const $$ = component.$$ = {
        fragment: null,
        ctx: [],
        // state
        props,
        update: noop,
        not_equal,
        bound: blank_object(),
        // lifecycle
        on_mount: [],
        on_destroy: [],
        on_disconnect: [],
        before_update: [],
        after_update: [],
        context: new Map(options.context || (parent_component ? parent_component.$$.context : [])),
        // everything else
        callbacks: blank_object(),
        dirty,
        skip_bound: false,
        root: options.target || parent_component.$$.root
    };
    append_styles && append_styles($$.root);
    let ready = false;
    $$.ctx = instance
        ? instance(component, options.props || {}, (i, ret, ...rest) => {
            const value = rest.length ? rest[0] : ret;
            if ($$.ctx && not_equal($$.ctx[i], $$.ctx[i] = value)) {
                if (!$$.skip_bound && $$.bound[i])
                    $$.bound[i](value);
                if (ready)
                    make_dirty(component, i);
            }
            return ret;
        })
        : [];
    $$.update();
    ready = true;
    run_all($$.before_update);
    // `false` as a special case of no DOM component
    $$.fragment = create_fragment ? create_fragment($$.ctx) : false;
    if (options.target) {
        if (options.hydrate) {
            start_hydrating();
            const nodes = children(options.target);
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            $$.fragment && $$.fragment.l(nodes);
            nodes.forEach(detach);
        }
        else {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            $$.fragment && $$.fragment.c();
        }
        if (options.intro)
            transition_in(component.$$.fragment);
        mount_component(component, options.target, options.anchor, options.customElement);
        end_hydrating();
        flush();
    }
    set_current_component(parent_component);
}
/**
 * Base class for Svelte components. Used when dev=false.
 */
class SvelteComponent {
    $destroy() {
        destroy_component(this, 1);
        this.$destroy = noop;
    }
    $on(type, callback) {
        if (!is_function(callback)) {
            return noop;
        }
        const callbacks = (this.$$.callbacks[type] || (this.$$.callbacks[type] = []));
        callbacks.push(callback);
        return () => {
            const index = callbacks.indexOf(callback);
            if (index !== -1)
                callbacks.splice(index, 1);
        };
    }
    $set($$props) {
        if (this.$$set && !is_empty($$props)) {
            this.$$.skip_bound = true;
            this.$$set($$props);
            this.$$.skip_bound = false;
        }
    }
}

/* generated by Svelte v3.59.1 */

function get_each_context(ctx, list, i) {
	const child_ctx = ctx.slice();
	child_ctx[5] = list[i];
	child_ctx[7] = i;
	return child_ctx;
}

// (371:10) {#if offer.image?.url}
function create_if_block_4(ctx) {
	let img;
	let img_src_value;
	let img_alt_value;

	return {
		c() {
			img = element("img");
			this.h();
		},
		l(nodes) {
			img = claim_element(nodes, "IMG", {
				class: true,
				src: true,
				alt: true,
				width: true,
				height: true,
				loading: true
			});

			this.h();
		},
		h() {
			attr(img, "class", "offer-card-image svelte-7mhaih");
			if (!src_url_equal(img.src, img_src_value = /*offer*/ ctx[5].image.url)) attr(img, "src", img_src_value);
			attr(img, "alt", img_alt_value = /*offer*/ ctx[5].image.alt || '');
			attr(img, "width", "1536");
			attr(img, "height", "1024");
			attr(img, "loading", "lazy");
		},
		m(target, anchor) {
			insert_hydration(target, img, anchor);
		},
		p(ctx, dirty) {
			if (dirty & /*offers*/ 1 && !src_url_equal(img.src, img_src_value = /*offer*/ ctx[5].image.url)) {
				attr(img, "src", img_src_value);
			}

			if (dirty & /*offers*/ 1 && img_alt_value !== (img_alt_value = /*offer*/ ctx[5].image.alt || '')) {
				attr(img, "alt", img_alt_value);
			}
		},
		d(detaching) {
			if (detaching) detach(img);
		}
	};
}

// (417:12) {#if offer.image?.url}
function create_if_block_3(ctx) {
	let img;
	let img_src_value;
	let img_alt_value;

	return {
		c() {
			img = element("img");
			this.h();
		},
		l(nodes) {
			img = claim_element(nodes, "IMG", {
				class: true,
				src: true,
				alt: true,
				width: true,
				height: true,
				loading: true
			});

			this.h();
		},
		h() {
			attr(img, "class", "offer-dialog-image svelte-7mhaih");
			if (!src_url_equal(img.src, img_src_value = /*offer*/ ctx[5].image.url)) attr(img, "src", img_src_value);
			attr(img, "alt", img_alt_value = /*offer*/ ctx[5].image.alt || '');
			attr(img, "width", "1536");
			attr(img, "height", "1024");
			attr(img, "loading", "lazy");
		},
		m(target, anchor) {
			insert_hydration(target, img, anchor);
		},
		p(ctx, dirty) {
			if (dirty & /*offers*/ 1 && !src_url_equal(img.src, img_src_value = /*offer*/ ctx[5].image.url)) {
				attr(img, "src", img_src_value);
			}

			if (dirty & /*offers*/ 1 && img_alt_value !== (img_alt_value = /*offer*/ ctx[5].image.alt || '')) {
				attr(img, "alt", img_alt_value);
			}
		},
		d(detaching) {
			if (detaching) detach(img);
		}
	};
}

// (434:14) {#if offer.description}
function create_if_block_2(ctx) {
	let p;
	let t_value = /*offer*/ ctx[5].description + "";
	let t;

	return {
		c() {
			p = element("p");
			t = text(t_value);
			this.h();
		},
		l(nodes) {
			p = claim_element(nodes, "P", { class: true });
			var p_nodes = children(p);
			t = claim_text(p_nodes, t_value);
			p_nodes.forEach(detach);
			this.h();
		},
		h() {
			attr(p, "class", "offer-description svelte-7mhaih");
		},
		m(target, anchor) {
			insert_hydration(target, p, anchor);
			append_hydration(p, t);
		},
		p(ctx, dirty) {
			if (dirty & /*offers*/ 1 && t_value !== (t_value = /*offer*/ ctx[5].description + "")) set_data(t, t_value);
		},
		d(detaching) {
			if (detaching) detach(p);
		}
	};
}

// (440:14) {#if offer.price}
function create_if_block_1(ctx) {
	let div;
	let span;
	let t0;
	let t1;
	let strong;
	let t2_value = /*offer*/ ctx[5].price + "";
	let t2;

	return {
		c() {
			div = element("div");
			span = element("span");
			t0 = text("Preis");
			t1 = space();
			strong = element("strong");
			t2 = text(t2_value);
			this.h();
		},
		l(nodes) {
			div = claim_element(nodes, "DIV", { class: true });
			var div_nodes = children(div);
			span = claim_element(div_nodes, "SPAN", { class: true });
			var span_nodes = children(span);
			t0 = claim_text(span_nodes, "Preis");
			span_nodes.forEach(detach);
			t1 = claim_space(div_nodes);
			strong = claim_element(div_nodes, "STRONG", { class: true });
			var strong_nodes = children(strong);
			t2 = claim_text(strong_nodes, t2_value);
			strong_nodes.forEach(detach);
			div_nodes.forEach(detach);
			this.h();
		},
		h() {
			attr(span, "class", "svelte-7mhaih");
			attr(strong, "class", "svelte-7mhaih");
			attr(div, "class", "offer-price svelte-7mhaih");
		},
		m(target, anchor) {
			insert_hydration(target, div, anchor);
			append_hydration(div, span);
			append_hydration(span, t0);
			append_hydration(div, t1);
			append_hydration(div, strong);
			append_hydration(strong, t2);
		},
		p(ctx, dirty) {
			if (dirty & /*offers*/ 1 && t2_value !== (t2_value = /*offer*/ ctx[5].price + "")) set_data(t2, t2_value);
		},
		d(detaching) {
			if (detaching) detach(div);
		}
	};
}

// (447:14) {#if offerTarget(offer).url}
function create_if_block(ctx) {
	let a;
	let span0;
	let t0_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).label + "";
	let t0;
	let t1;
	let span1;
	let t2;
	let a_href_value;

	return {
		c() {
			a = element("a");
			span0 = element("span");
			t0 = text(t0_value);
			t1 = space();
			span1 = element("span");
			t2 = text("→");
			this.h();
		},
		l(nodes) {
			a = claim_element(nodes, "A", { class: true, href: true });
			var a_nodes = children(a);
			span0 = claim_element(a_nodes, "SPAN", {});
			var span0_nodes = children(span0);
			t0 = claim_text(span0_nodes, t0_value);
			span0_nodes.forEach(detach);
			t1 = claim_space(a_nodes);
			span1 = claim_element(a_nodes, "SPAN", { "aria-hidden": true });
			var span1_nodes = children(span1);
			t2 = claim_text(span1_nodes, "→");
			span1_nodes.forEach(detach);
			a_nodes.forEach(detach);
			this.h();
		},
		h() {
			attr(span1, "aria-hidden", "true");
			attr(a, "class", "offer-link svelte-7mhaih");
			attr(a, "href", a_href_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url);
		},
		m(target, anchor) {
			insert_hydration(target, a, anchor);
			append_hydration(a, span0);
			append_hydration(span0, t0);
			append_hydration(a, t1);
			append_hydration(a, span1);
			append_hydration(span1, t2);
		},
		p(ctx, dirty) {
			if (dirty & /*offers*/ 1 && t0_value !== (t0_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).label + "")) set_data(t0, t0_value);

			if (dirty & /*offers*/ 1 && a_href_value !== (a_href_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url)) {
				attr(a, "href", a_href_value);
			}
		},
		d(detaching) {
			if (detaching) detach(a);
		}
	};
}

// (359:4) {#each offers || [] as offer, index}
function create_each_block(ctx) {
	let article;
	let a;
	let t0;
	let div0;
	let h30;
	let t1_value = /*offer*/ ctx[5].title + "";
	let t1;
	let t2;
	let span1;
	let t3;
	let span0;
	let t4;
	let a_href_value;
	let t5;
	let dialog;
	let div2;
	let form;
	let button;
	let span2;
	let t6;
	let t7;
	let t8;
	let div1;
	let h31;
	let t9_value = /*offer*/ ctx[5].title + "";
	let t9;
	let t10;
	let t11;
	let t12;
	let show_if = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url;
	let t13;
	let mounted;
	let dispose;
	let if_block0 = /*offer*/ ctx[5].image?.url && create_if_block_4(ctx);
	let if_block1 = /*offer*/ ctx[5].image?.url && create_if_block_3(ctx);
	let if_block2 = /*offer*/ ctx[5].description && create_if_block_2(ctx);
	let if_block3 = /*offer*/ ctx[5].price && create_if_block_1(ctx);
	let if_block4 = show_if && create_if_block(ctx);

	return {
		c() {
			article = element("article");
			a = element("a");
			if (if_block0) if_block0.c();
			t0 = space();
			div0 = element("div");
			h30 = element("h3");
			t1 = text(t1_value);
			t2 = space();
			span1 = element("span");
			t3 = text("Details & Preis\n              ");
			span0 = element("span");
			t4 = text("↗");
			t5 = space();
			dialog = element("dialog");
			div2 = element("div");
			form = element("form");
			button = element("button");
			span2 = element("span");
			t6 = text("×");
			t7 = space();
			if (if_block1) if_block1.c();
			t8 = space();
			div1 = element("div");
			h31 = element("h3");
			t9 = text(t9_value);
			t10 = space();
			if (if_block2) if_block2.c();
			t11 = space();
			if (if_block3) if_block3.c();
			t12 = space();
			if (if_block4) if_block4.c();
			t13 = space();
			this.h();
		},
		l(nodes) {
			article = claim_element(nodes, "ARTICLE", { class: true });
			var article_nodes = children(article);

			a = claim_element(article_nodes, "A", {
				class: true,
				href: true,
				"aria-haspopup": true,
				"aria-controls": true,
				"aria-labelledby": true
			});

			var a_nodes = children(a);
			if (if_block0) if_block0.l(a_nodes);
			t0 = claim_space(a_nodes);
			div0 = claim_element(a_nodes, "DIV", { class: true });
			var div0_nodes = children(div0);
			h30 = claim_element(div0_nodes, "H3", { id: true, class: true });
			var h30_nodes = children(h30);
			t1 = claim_text(h30_nodes, t1_value);
			h30_nodes.forEach(detach);
			t2 = claim_space(div0_nodes);
			span1 = claim_element(div0_nodes, "SPAN", { class: true });
			var span1_nodes = children(span1);
			t3 = claim_text(span1_nodes, "Details & Preis\n              ");
			span0 = claim_element(span1_nodes, "SPAN", { "aria-hidden": true });
			var span0_nodes = children(span0);
			t4 = claim_text(span0_nodes, "↗");
			span0_nodes.forEach(detach);
			span1_nodes.forEach(detach);
			div0_nodes.forEach(detach);
			a_nodes.forEach(detach);
			t5 = claim_space(article_nodes);

			dialog = claim_element(article_nodes, "DIALOG", {
				id: true,
				class: true,
				"aria-labelledby": true
			});

			var dialog_nodes = children(dialog);
			div2 = claim_element(dialog_nodes, "DIV", { class: true });
			var div2_nodes = children(div2);
			form = claim_element(div2_nodes, "FORM", { method: true, class: true });
			var form_nodes = children(form);

			button = claim_element(form_nodes, "BUTTON", {
				type: true,
				class: true,
				"aria-label": true
			});

			var button_nodes = children(button);
			span2 = claim_element(button_nodes, "SPAN", { "aria-hidden": true });
			var span2_nodes = children(span2);
			t6 = claim_text(span2_nodes, "×");
			span2_nodes.forEach(detach);
			button_nodes.forEach(detach);
			form_nodes.forEach(detach);
			t7 = claim_space(div2_nodes);
			if (if_block1) if_block1.l(div2_nodes);
			t8 = claim_space(div2_nodes);
			div1 = claim_element(div2_nodes, "DIV", { class: true });
			var div1_nodes = children(div1);
			h31 = claim_element(div1_nodes, "H3", { id: true, class: true });
			var h31_nodes = children(h31);
			t9 = claim_text(h31_nodes, t9_value);
			h31_nodes.forEach(detach);
			t10 = claim_space(div1_nodes);
			if (if_block2) if_block2.l(div1_nodes);
			t11 = claim_space(div1_nodes);
			if (if_block3) if_block3.l(div1_nodes);
			t12 = claim_space(div1_nodes);
			if (if_block4) if_block4.l(div1_nodes);
			div1_nodes.forEach(detach);
			div2_nodes.forEach(detach);
			dialog_nodes.forEach(detach);
			t13 = claim_space(article_nodes);
			article_nodes.forEach(detach);
			this.h();
		},
		h() {
			attr(h30, "id", 'offer-title-' + /*index*/ ctx[7]);
			attr(h30, "class", "svelte-7mhaih");
			attr(span0, "aria-hidden", "true");
			attr(span1, "class", "offer-card-action svelte-7mhaih");
			attr(div0, "class", "offer-card-body svelte-7mhaih");
			attr(a, "class", "offer-card svelte-7mhaih");
			attr(a, "href", a_href_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url);
			attr(a, "aria-haspopup", "dialog");
			attr(a, "aria-controls", 'offer-dialog-' + /*index*/ ctx[7]);
			attr(a, "aria-labelledby", 'offer-title-' + /*index*/ ctx[7]);
			attr(span2, "aria-hidden", "true");
			attr(button, "type", "submit");
			attr(button, "class", "offer-close svelte-7mhaih");
			attr(button, "aria-label", "Angebot schließen");
			attr(form, "method", "dialog");
			attr(form, "class", "offer-close-form svelte-7mhaih");
			attr(h31, "id", 'offer-dialog-title-' + /*index*/ ctx[7]);
			attr(h31, "class", "svelte-7mhaih");
			attr(div1, "class", "offer-dialog-body svelte-7mhaih");
			attr(div2, "class", "offer-dialog-layout svelte-7mhaih");
			toggle_class(div2, "with-image", /*offer*/ ctx[5].image?.url);
			attr(dialog, "id", 'offer-dialog-' + /*index*/ ctx[7]);
			attr(dialog, "class", "offer-dialog svelte-7mhaih");
			attr(dialog, "aria-labelledby", 'offer-dialog-title-' + /*index*/ ctx[7]);
			attr(article, "class", "offer svelte-7mhaih");
		},
		m(target, anchor) {
			insert_hydration(target, article, anchor);
			append_hydration(article, a);
			if (if_block0) if_block0.m(a, null);
			append_hydration(a, t0);
			append_hydration(a, div0);
			append_hydration(div0, h30);
			append_hydration(h30, t1);
			append_hydration(div0, t2);
			append_hydration(div0, span1);
			append_hydration(span1, t3);
			append_hydration(span1, span0);
			append_hydration(span0, t4);
			append_hydration(article, t5);
			append_hydration(article, dialog);
			append_hydration(dialog, div2);
			append_hydration(div2, form);
			append_hydration(form, button);
			append_hydration(button, span2);
			append_hydration(span2, t6);
			append_hydration(div2, t7);
			if (if_block1) if_block1.m(div2, null);
			append_hydration(div2, t8);
			append_hydration(div2, div1);
			append_hydration(div1, h31);
			append_hydration(h31, t9);
			append_hydration(div1, t10);
			if (if_block2) if_block2.m(div1, null);
			append_hydration(div1, t11);
			if (if_block3) if_block3.m(div1, null);
			append_hydration(div1, t12);
			if (if_block4) if_block4.m(div1, null);
			append_hydration(article, t13);

			if (!mounted) {
				dispose = [
					listen(a, "click", openOffer),
					listen(dialog, "pointerdown", closeOnBackdrop)
				];

				mounted = true;
			}
		},
		p(ctx, dirty) {
			if (/*offer*/ ctx[5].image?.url) {
				if (if_block0) {
					if_block0.p(ctx, dirty);
				} else {
					if_block0 = create_if_block_4(ctx);
					if_block0.c();
					if_block0.m(a, t0);
				}
			} else if (if_block0) {
				if_block0.d(1);
				if_block0 = null;
			}

			if (dirty & /*offers*/ 1 && t1_value !== (t1_value = /*offer*/ ctx[5].title + "")) set_data(t1, t1_value);

			if (dirty & /*offers*/ 1 && a_href_value !== (a_href_value = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url)) {
				attr(a, "href", a_href_value);
			}

			if (/*offer*/ ctx[5].image?.url) {
				if (if_block1) {
					if_block1.p(ctx, dirty);
				} else {
					if_block1 = create_if_block_3(ctx);
					if_block1.c();
					if_block1.m(div2, t8);
				}
			} else if (if_block1) {
				if_block1.d(1);
				if_block1 = null;
			}

			if (dirty & /*offers*/ 1 && t9_value !== (t9_value = /*offer*/ ctx[5].title + "")) set_data(t9, t9_value);

			if (/*offer*/ ctx[5].description) {
				if (if_block2) {
					if_block2.p(ctx, dirty);
				} else {
					if_block2 = create_if_block_2(ctx);
					if_block2.c();
					if_block2.m(div1, t11);
				}
			} else if (if_block2) {
				if_block2.d(1);
				if_block2 = null;
			}

			if (/*offer*/ ctx[5].price) {
				if (if_block3) {
					if_block3.p(ctx, dirty);
				} else {
					if_block3 = create_if_block_1(ctx);
					if_block3.c();
					if_block3.m(div1, t12);
				}
			} else if (if_block3) {
				if_block3.d(1);
				if_block3 = null;
			}

			if (dirty & /*offers*/ 1) show_if = /*offerTarget*/ ctx[2](/*offer*/ ctx[5]).url;

			if (show_if) {
				if (if_block4) {
					if_block4.p(ctx, dirty);
				} else {
					if_block4 = create_if_block(ctx);
					if_block4.c();
					if_block4.m(div1, null);
				}
			} else if (if_block4) {
				if_block4.d(1);
				if_block4 = null;
			}

			if (dirty & /*offers*/ 1) {
				toggle_class(div2, "with-image", /*offer*/ ctx[5].image?.url);
			}
		},
		d(detaching) {
			if (detaching) detach(article);
			if (if_block0) if_block0.d();
			if (if_block1) if_block1.d();
			if (if_block2) if_block2.d();
			if (if_block3) if_block3.d();
			if (if_block4) if_block4.d();
			mounted = false;
			run_all(dispose);
		}
	};
}

function create_fragment(ctx) {
	let section;
	let h2;
	let t0;
	let t1;
	let div;
	let each_value = /*offers*/ ctx[0] || [];
	let each_blocks = [];

	for (let i = 0; i < each_value.length; i += 1) {
		each_blocks[i] = create_each_block(get_each_context(ctx, each_value, i));
	}

	return {
		c() {
			section = element("section");
			h2 = element("h2");
			t0 = text(/*section_title*/ ctx[1]);
			t1 = space();
			div = element("div");

			for (let i = 0; i < each_blocks.length; i += 1) {
				each_blocks[i].c();
			}

			this.h();
		},
		l(nodes) {
			section = claim_element(nodes, "SECTION", {
				id: true,
				class: true,
				"aria-labelledby": true
			});

			var section_nodes = children(section);
			h2 = claim_element(section_nodes, "H2", { id: true, class: true });
			var h2_nodes = children(h2);
			t0 = claim_text(h2_nodes, /*section_title*/ ctx[1]);
			h2_nodes.forEach(detach);
			t1 = claim_space(section_nodes);
			div = claim_element(section_nodes, "DIV", { class: true });
			var div_nodes = children(div);

			for (let i = 0; i < each_blocks.length; i += 1) {
				each_blocks[i].l(div_nodes);
			}

			div_nodes.forEach(detach);
			section_nodes.forEach(detach);
			this.h();
		},
		h() {
			attr(h2, "id", "study-offers-title");
			attr(h2, "class", "svelte-7mhaih");
			attr(div, "class", "offer-grid svelte-7mhaih");
			attr(section, "id", "angebote-studierende");
			attr(section, "class", "study-offers svelte-7mhaih");
			attr(section, "aria-labelledby", "study-offers-title");
		},
		m(target, anchor) {
			insert_hydration(target, section, anchor);
			append_hydration(section, h2);
			append_hydration(h2, t0);
			append_hydration(section, t1);
			append_hydration(section, div);

			for (let i = 0; i < each_blocks.length; i += 1) {
				if (each_blocks[i]) {
					each_blocks[i].m(div, null);
				}
			}
		},
		p(ctx, [dirty]) {
			if (dirty & /*section_title*/ 2) set_data(t0, /*section_title*/ ctx[1]);

			if (dirty & /*closeOnBackdrop, offers, offerTarget, openOffer*/ 5) {
				each_value = /*offers*/ ctx[0] || [];
				let i;

				for (i = 0; i < each_value.length; i += 1) {
					const child_ctx = get_each_context(ctx, each_value, i);

					if (each_blocks[i]) {
						each_blocks[i].p(child_ctx, dirty);
					} else {
						each_blocks[i] = create_each_block(child_ctx);
						each_blocks[i].c();
						each_blocks[i].m(div, null);
					}
				}

				for (; i < each_blocks.length; i += 1) {
					each_blocks[i].d(1);
				}

				each_blocks.length = each_value.length;
			}
		},
		i: noop,
		o: noop,
		d(detaching) {
			if (detaching) detach(section);
			destroy_each(each_blocks, detaching);
		}
	};
}

function openOffer(event) {
	if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
		return;
	}

	const card = event.currentTarget;
	const dialog = card.closest('.offer').querySelector('.offer-dialog');

	if (!dialog || typeof dialog.showModal !== 'function') {
		return;
	}

	event.preventDefault();
	dialog.showModal();
}

function closeOnBackdrop(event) {
	if (event.target === event.currentTarget) {
		event.currentTarget.close();
	}
}

function instance($$self, $$props, $$invalidate) {
	let { props } = $$props;
	let { offers } = $$props;
	let { section_title } = $$props;

	const links = {
		'Prüfung vorbereiten': {
			url: '/statistik-beratung-fuer-studierende/statistik-mathematik',
			label: 'Zur Prüfungsvorbereitung'
		},
		'Gemeinsam auswerten': {
			url: '/statistik-beratung-fuer-studierende/statistische-auswertung',
			label: 'Zur gemeinsamen Auswertung'
		},
		'Auswertung zum Fixpreis': {
			url: '/statistik-beratung-fuer-studierende/auswertung-abschlussarbeit',
			label: 'Zur Auswertung zum Fixpreis'
		}
	};

	function offerTarget(offer) {
		const fallback = links[offer.title?.trim()];
		const link = offer.link || offer.url;

		const url = typeof link === 'string'
		? link
		: link?.url || link?.href;

		return {
			url: url?.trim() || fallback?.url,
			label: link?.label?.trim() || fallback?.label || 'Zum Angebot'
		};
	}

	$$self.$$set = $$props => {
		if ('props' in $$props) $$invalidate(3, props = $$props.props);
		if ('offers' in $$props) $$invalidate(0, offers = $$props.offers);
		if ('section_title' in $$props) $$invalidate(1, section_title = $$props.section_title);
	};

	return [offers, section_title, offerTarget, props];
}

class Component extends SvelteComponent {
	constructor(options) {
		super();
		init(this, options, instance, create_fragment, safe_not_equal, { props: 3, offers: 0, section_title: 1 });
	}
}

export { Component as default };
