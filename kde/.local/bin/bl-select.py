#!/usr/bin/python3
"""Select displays using the terminal, without changing their configuration."""
import os
import signal
import sys
import termios

import gi

gi.require_version('Gdk', '3.0')
gi.require_version('Gtk', '3.0')
gi.require_version('GtkLayerShell', '0.1')
from gi.repository import Gdk, GLib, GLibUnix, Gtk, GtkLayerShell


def parse_selection(text, count):
    parts = text.split()
    if not parts or any(not part.isascii() or not part.isdecimal() for part in parts):
        raise ValueError
    numbers = {int(part) for part in parts}
    if not all(1 <= number <= count for number in numbers):
        raise ValueError
    return numbers


def main():
    if not Gtk.init_check()[0] or not GtkLayerShell.is_supported():
        print('GTK layer shell is not available in this session.', file=sys.stderr)
        return 1
    display = Gdk.Display.get_default()
    monitors = [display.get_monitor(i) for i in range(display.get_n_monitors())]
    monitors.sort(key=lambda monitor: (monitor.get_geometry().x, monitor.get_geometry().y))
    if not monitors:
        print('No displays found.', file=sys.stderr)
        return 1

    windows = []
    selecting = True
    pending = b''
    result = 0

    def quit_with(code):
        nonlocal result
        result = code
        Gtk.main_quit()
        return False

    def disconnected(*_args):
        print('\nDisplay configuration changed; exiting.', file=sys.stderr)
        quit_with(1)

    display.connect('monitor-added', disconnected)
    display.connect('monitor-removed', disconnected)
    display.connect('closed', disconnected)

    provider = Gtk.CssProvider()
    provider.load_from_data(b'''
        window { background: black; }
        label { color: white; font: bold 120px sans-serif; padding: 24px 48px; }
    ''')
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

    def window(monitor, number=None):
        win = Gtk.Window()
        GtkLayerShell.init_for_window(win)
        GtkLayerShell.set_layer(win, GtkLayerShell.Layer.OVERLAY)
        GtkLayerShell.set_monitor(win, monitor)
        GtkLayerShell.set_keyboard_mode(win, GtkLayerShell.KeyboardMode.NONE)
        GtkLayerShell.set_exclusive_zone(win, -1)
        if number is None:
            for edge in (GtkLayerShell.Edge.TOP, GtkLayerShell.Edge.BOTTOM,
                         GtkLayerShell.Edge.LEFT, GtkLayerShell.Edge.RIGHT):
                GtkLayerShell.set_anchor(win, edge, True)
        else:
            win.add(Gtk.Label(label=str(number)))
        win.connect('destroy', lambda *_: quit_with(1) if win in windows else None)
        windows.append(win)
        win.show_all()

    def clear_windows():
        while windows:
            windows.pop().destroy()

    def input_ready(_source, condition):
        nonlocal selecting, pending
        if condition & (GLib.IO_HUP | GLib.IO_ERR | GLib.IO_NVAL):
            return quit_with(1)
        data = os.read(0, 4096)
        if not selecting:
            return True  # Drain typing, including Ctrl+D, without dismissing the overlays.
        if not data:
            return quit_with(1)
        pending += data
        if b'\n' not in pending:
            return True
        line, pending = pending.split(b'\n', 1)
        try:
            numbers = parse_selection(line.decode('ascii'), len(monitors))
        except ValueError:
            print('Enter valid display numbers separated by spaces: ', end='', flush=True)
            pending = b''
            return True
        selecting = False
        clear_windows()
        for number in sorted(numbers):
            window(monitors[number - 1])
        print('Selected displays are black. Press Ctrl+C here to restore them.', flush=True)
        return True

    try:
        for index, monitor in enumerate(monitors, 1):
            window(monitor, index)
        for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
            GLibUnix.signal_add(GLib.PRIORITY_DEFAULT, sig, lambda s: quit_with(128 + s), sig)
        events = GLib.IO_IN | GLib.IO_HUP | GLib.IO_ERR | GLib.IO_NVAL
        GLib.io_add_watch(sys.stdin, GLib.PRIORITY_DEFAULT, events, input_ready)
        print('Enter display numbers separated by spaces (e.g. 1 2): ', end='', flush=True)
        Gtk.main()
    finally:
        clear_windows()
        try:
            termios.tcflush(0, termios.TCIFLUSH)
        except OSError:
            pass  # The terminal may have disconnected.
    return result


if __name__ == '__main__':
    sys.exit(main())
